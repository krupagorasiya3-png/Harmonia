import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import create_access_token, get_current_user, hash_password, verify_password
from ..database import get_db
from ..models import (
    AIConversationPreference,
    MenstrualCycle,
    PeriodRecord,
    User,
    UserProfile,
)
from ..schemas import (
    AuthResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    OnboardingRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserOut,
)
from ..seed import DEMO_EMAIL, PARTNER_DEMO_EMAIL
from ..services.cycle_engine import recompute_cycle_metrics

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email_clean = payload.email.strip().lower()
    if db.query(User).filter(User.email == email_clean).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    user = User(
        full_name=payload.full_name.strip(),
        email=email_clean,
        hashed_password=hash_password(payload.password),
        role=payload.role if payload.role in ("user", "partner") else "user",
        is_demo=False,
        onboarding_completed=False,
    )
    db.add(user)
    db.flush()

    db.add(UserProfile(user_id=user.id, preferred_language="en"))
    db.add(AIConversationPreference(user_id=user.id, preferred_language="en"))
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email_clean = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_clean, User.is_active == True).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    expires = timedelta(days=30) if payload.remember_me else timedelta(hours=12)
    token = create_access_token(user.id, user.email, expires_delta=expires)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/demo-login", response_model=AuthResponse)
def demo_login(role: str = "user", db: Session = Depends(get_db)):
    target_email = PARTNER_DEMO_EMAIL if role == "partner" else DEMO_EMAIL
    user = db.query(User).filter(User.email == target_email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Demo account not initialized.")
    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.post("/onboarding", response_model=UserOut)
def complete_onboarding(
    payload: OnboardingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
    if not profile:
        profile = UserProfile(user_id=current_user.id)
        db.add(profile)

    profile.age = payload.age
    profile.preferred_language = payload.preferred_language or "en"
    profile.dietary_preference = payload.dietary_preference or "vegetarian"
    profile.wellness_goals = payload.wellness_goals
    profile.avg_cycle_length = payload.avg_cycle_length or 28
    profile.typical_period_duration = payload.typical_period_duration or 5
    profile.pcos_status = payload.pcos_status or "none"
    profile.optional_symptoms = payload.optional_symptoms
    profile.allergies = payload.allergies
    profile.dietary_restrictions = payload.dietary_restrictions
    profile.notifications_enabled = payload.notifications_enabled
    profile.period_reminders = payload.period_reminders
    profile.medicine_reminders_enabled = payload.medicine_reminders_enabled
    profile.wellness_nudges = payload.wellness_nudges
    profile.privacy_analytics_consent = payload.privacy_analytics_consent
    profile.ai_context_consent = payload.ai_context_consent

    ai_pref = db.query(AIConversationPreference).filter(AIConversationPreference.user_id == current_user.id).first()
    if ai_pref:
        ai_pref.preferred_language = payload.preferred_language or "en"
        ai_pref.use_cycle_context = payload.ai_context_consent
        ai_pref.use_mood_context = payload.ai_context_consent
        ai_pref.use_nutrition_context = payload.ai_context_consent

    # Optionally create initial menstrual cycle if provided
    if payload.last_period_start:
        existing_cyc = (
            db.query(MenstrualCycle)
            .filter(MenstrualCycle.user_id == current_user.id, MenstrualCycle.start_date == payload.last_period_start)
            .first()
        )
        if not existing_cyc:
            end_dt = payload.last_period_end
            if end_dt and end_dt < payload.last_period_start:
                end_dt = payload.last_period_start
            cyc = MenstrualCycle(
                user_id=current_user.id,
                start_date=payload.last_period_start,
                end_date=end_dt,
                is_confirmed=True,
                is_demo_data=False,
            )
            db.add(cyc)
            db.flush()
            if end_dt:
                days_cnt = min(14, (end_dt - payload.last_period_start).days + 1)
                for offset in range(days_cnt):
                    db.add(PeriodRecord(
                        user_id=current_user.id,
                        cycle_id=cyc.id,
                        record_date=payload.last_period_start + timedelta(days=offset),
                        flow_level="medium",
                        is_confirmed=True,
                    ))
            all_cycles = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == current_user.id).all()
            recompute_cycle_metrics(all_cycles)

    current_user.onboarding_completed = True
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.strip().lower()).first()
    if not user:
        return {
            "message": "If an account exists for this email, a reset token has been generated.",
            "is_simulated": True,
        }
    token = secrets.token_urlsafe(12)
    user.reset_token = token
    user.reset_token_expires = datetime.now(timezone.utc) + timedelta(minutes=30)
    db.commit()
    return {
        "message": "Demo mode: no email server configured. Use the generated reset token below within 30 minutes.",
        "is_simulated": True,
        "demo_reset_token": token,
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.strip().lower()).first()
    if not user or not user.reset_token or user.reset_token != payload.reset_token:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")
    if user.reset_token_expires and user.reset_token_expires.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Reset token has expired.")
    user.hashed_password = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()
    return {"message": "Password has been updated. You may now sign in."}


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully."}


@router.delete("/account")
def delete_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.delete(current_user)
    db.commit()
    return {"message": "Account and associated personal records have been deleted."}
