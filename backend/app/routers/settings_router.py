from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import (
    AIConversationPreference,
    DoctorAppointment,
    JournalEntry,
    MealRecord,
    MedicineReminder,
    MenstrualCycle,
    MoodRecord,
    Notification,
    SymptomRecord,
    User,
    UserProfile,
)
from ..schemas import SettingsUpdateRequest

router = APIRouter(prefix="/api", tags=["Settings & Search"])


@router.get("/settings")
def get_settings_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = current_user.profile
    ai_pref = current_user.ai_preferences
    return {
        "user": {
            "id": current_user.id,
            "full_name": current_user.full_name,
            "email": current_user.email,
            "role": current_user.role,
            "is_demo": current_user.is_demo,
        },
        "profile": {
            "age": profile.age if profile else None,
            "preferred_language": profile.preferred_language if profile else "en",
            "dietary_preference": profile.dietary_preference if profile else "vegetarian",
            "wellness_goals": profile.wellness_goals if profile else [],
            "avg_cycle_length": profile.avg_cycle_length if profile else 28,
            "typical_period_duration": profile.typical_period_duration if profile else 5,
            "pcos_status": profile.pcos_status if profile else "none",
            "allergies": profile.allergies if profile else [],
            "dietary_restrictions": profile.dietary_restrictions if profile else [],
            "daily_water_target_ml": profile.daily_water_target_ml if profile else 2250,
            "daily_sleep_target_hours": profile.daily_sleep_target_hours if profile else 8.0,
            "notifications_enabled": profile.notifications_enabled if profile else True,
            "period_reminders": profile.period_reminders if profile else True,
            "medicine_reminders_enabled": profile.medicine_reminders_enabled if profile else True,
            "wellness_nudges": profile.wellness_nudges if profile else True,
            "privacy_analytics_consent": profile.privacy_analytics_consent if profile else True,
            "ai_context_consent": profile.ai_context_consent if profile else True,
        },
        "ai_preferences": {
            "preferred_language": ai_pref.preferred_language if ai_pref else "en",
            "tone": ai_pref.tone if ai_pref else "warm_empathetic",
            "use_cycle_context": ai_pref.use_cycle_context if ai_pref else True,
            "use_mood_context": ai_pref.use_mood_context if ai_pref else True,
            "use_nutrition_context": ai_pref.use_nutrition_context if ai_pref else True,
        },
    }


@router.put("/settings")
def update_settings_data(
    payload: SettingsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None and payload.full_name.strip():
        current_user.full_name = payload.full_name.strip()

    profile = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
    if not profile:
        profile = UserProfile(user_id=current_user.id)
        db.add(profile)

    fields = [
        "age", "preferred_language", "dietary_preference", "wellness_goals",
        "avg_cycle_length", "typical_period_duration", "pcos_status",
        "allergies", "dietary_restrictions", "daily_water_target_ml",
        "daily_sleep_target_hours", "notifications_enabled", "period_reminders",
        "medicine_reminders_enabled", "wellness_nudges",
        "privacy_analytics_consent", "ai_context_consent",
    ]
    for f in fields:
        val = getattr(payload, f)
        if val is not None:
            setattr(profile, f, val)

    if payload.preferred_language is not None:
        ai_pref = db.query(AIConversationPreference).filter(AIConversationPreference.user_id == current_user.id).first()
        if ai_pref:
            ai_pref.preferred_language = payload.preferred_language

    db.commit()
    return {"message": "Settings saved."}


@router.get("/notifications")
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(20)
        .all()
    )
    return {
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "category": n.category,
                "is_read": n.is_read,
                "action_route": n.action_route,
                "created_at": n.created_at.isoformat(),
            }
            for n in rows
        ]
    }


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == current_user.id).first()
    if n:
        n.is_read = True
        db.commit()
    return {"ok": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(Notification).filter(Notification.user_id == current_user.id, Notification.is_read == False).update({"is_read": True})
    db.commit()
    return {"ok": True}


@router.get("/settings/export")
def export_user_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cycles = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == current_user.id).all()
    moods = db.query(MoodRecord).filter(MoodRecord.user_id == current_user.id).all()
    journals = db.query(JournalEntry).filter(JournalEntry.user_id == current_user.id).all()
    symptoms = db.query(SymptomRecord).filter(SymptomRecord.user_id == current_user.id).all()
    medicines = db.query(MedicineReminder).filter(MedicineReminder.user_id == current_user.id).all()
    appointments = db.query(DoctorAppointment).filter(DoctorAppointment.user_id == current_user.id).all()

    return {
        "exported_for": current_user.email,
        "full_name": current_user.full_name,
        "cycles": [{"start_date": c.start_date.isoformat(), "end_date": c.end_date.isoformat() if c.end_date else None, "cycle_length": c.cycle_length} for c in cycles],
        "moods": [{"date": m.recorded_date.isoformat(), "mood": m.mood, "intensity": m.intensity} for m in moods],
        "journals": [{"date": j.entry_date.isoformat(), "title": j.title, "content": j.content} for j in journals],
        "symptoms": [{"date": s.recorded_date.isoformat(), "symptom": s.symptom_name, "severity": s.severity} for s in symptoms],
        "medicines": [{"name": med.medicine_name, "dosage": med.dosage, "schedule": med.schedule_time} for med in medicines],
        "appointments": [{"doctor": a.doctor_name, "date": a.appointment_date.isoformat(), "time": a.appointment_time} for a in appointments],
    }


@router.get("/search")
def global_search(
    q: str = Query(min_length=1, max_length=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    term = f"%{q.strip()}%"
    results = []

    nav_pages = [
        ("Overview Dashboard", "/dashboard", "Home wellness & cycle summary"),
        ("Cycle Tracker", "/cycle", "Menstrual calendar, period start/end & predictions"),
        ("AI Companion", "/companion", "Multilingual empathetic AI wellness companion"),
        ("Mood Journal", "/mood", "Daily mood check-ins & private journal"),
        ("Nutrition & Diet", "/nutrition", "Meal plans, recipes & grocery list"),
        ("Wellness Tracker", "/wellness", "Water intake, sleep, activity & energy"),
        ("Health Insights", "/insights", "Cycle & wellness charts and monthly reports"),
        ("Health Records", "/records", "Symptoms, medicines, appointments & PDF reports"),
        ("Partner Connect", "/partner", "Permission-controlled partner sharing"),
        ("Settings", "/settings", "Profile, language, privacy & data export"),
    ]
    q_low = q.strip().lower()
    for title, route, desc in nav_pages:
        if q_low in title.lower() or q_low in desc.lower():
            results.append({"type": "Page", "title": title, "subtitle": desc, "route": route})

    meals = db.query(MealRecord).filter(MealRecord.user_id == current_user.id, MealRecord.meal_name.ilike(term)).limit(4).all()
    for m in meals:
        results.append({"type": "Meal", "title": m.meal_name, "subtitle": f"{m.day_of_week} {m.meal_slot}", "route": "/nutrition"})

    syms = db.query(SymptomRecord).filter(SymptomRecord.user_id == current_user.id, SymptomRecord.symptom_name.ilike(term)).limit(4).all()
    for s in syms:
        results.append({"type": "Symptom", "title": s.symptom_name, "subtitle": f"Logged {s.recorded_date.isoformat()}", "route": "/records"})

    meds = db.query(MedicineReminder).filter(MedicineReminder.user_id == current_user.id, MedicineReminder.medicine_name.ilike(term)).limit(4).all()
    for med in meds:
        results.append({"type": "Medicine", "title": med.medicine_name, "subtitle": f"{med.dosage} at {med.schedule_time}", "route": "/records"})

    return {"results": results[:12]}
