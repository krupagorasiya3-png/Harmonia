from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..config import get_settings
from ..database import get_db
from ..models import (
    AIConversationMessage,
    AIConversationPreference,
    AIConversationSession,
    MenstrualCycle,
    MoodRecord,
    User,
)
from ..schemas import AIMessageSendRequest, AIPreferencesUpdateRequest, AISessionCreateRequest
from ..services.ai_companion import generate_ai_reply
from ..services.cycle_engine import estimate_cycle_state

router = APIRouter(prefix="/api/ai", tags=["AI Companion"])

WELCOME_MESSAGE = (
    "Hello! I'm Harmonia, your personal wellness companion. You can talk to me about your health, "
    "your feelings, or simply how your day is going. I'm here to listen."
)


@router.get("/status")
def get_ai_status(current_user: User = Depends(get_current_user)):
    settings = get_settings()
    gemini_count = len(settings.gemini_api_keys_list)
    return {
        "has_real_llm": settings.has_real_llm,
        "gemini_keys_configured": gemini_count,
        "mode_label": (
            f"Live AI ({settings.LLM_PROVIDER or ('Gemini' if gemini_count else 'OpenAI')})"
            if settings.has_real_llm
            else "Demo Contextual Wellness Assistant (No external LLM key configured)"
        ),
        "supported_languages": [
            {"code": "en", "label": "English"},
            {"code": "hi", "label": "Hindi"},
            {"code": "hinglish", "label": "Hinglish"},
            {"code": "gu", "label": "Gujarati"},
            {"code": "gujlish", "label": "Gujlish"},
        ],
    }


@router.get("/preferences")
def get_ai_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pref = db.query(AIConversationPreference).filter(AIConversationPreference.user_id == current_user.id).first()
    if not pref:
        pref = AIConversationPreference(user_id=current_user.id)
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return {
        "preferred_language": pref.preferred_language,
        "tone": pref.tone,
        "use_cycle_context": pref.use_cycle_context,
        "use_mood_context": pref.use_mood_context,
        "use_nutrition_context": pref.use_nutrition_context,
    }


@router.put("/preferences")
def update_ai_preferences(
    payload: AIPreferencesUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pref = db.query(AIConversationPreference).filter(AIConversationPreference.user_id == current_user.id).first()
    if not pref:
        pref = AIConversationPreference(user_id=current_user.id)
        db.add(pref)
    if payload.preferred_language is not None:
        pref.preferred_language = payload.preferred_language
    if payload.tone is not None:
        pref.tone = payload.tone
    if payload.use_cycle_context is not None:
        pref.use_cycle_context = payload.use_cycle_context
    if payload.use_mood_context is not None:
        pref.use_mood_context = payload.use_mood_context
    if payload.use_nutrition_context is not None:
        pref.use_nutrition_context = payload.use_nutrition_context
    db.commit()
    return {"message": "AI preferences updated."}


@router.get("/sessions")
def list_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sessions = (
        db.query(AIConversationSession)
        .filter(AIConversationSession.user_id == current_user.id)
        .order_by(AIConversationSession.updated_at.desc())
        .all()
    )
    return {
        "sessions": [
            {
                "id": s.id,
                "title": s.title,
                "language": s.language,
                "context_topic": s.context_topic,
                "updated_at": s.updated_at.isoformat(),
            }
            for s in sessions
        ]
    }


@router.post("/sessions")
def create_session(
    payload: AISessionCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = AIConversationSession(
        user_id=current_user.id,
        title=(payload.title or "Conversation with Harmonia").strip(),
        language=payload.language,
        context_topic=payload.context_topic,
    )
    db.add(session)
    db.flush()
    db.add(AIConversationMessage(
        session_id=session.id,
        user_id=current_user.id,
        role="assistant",
        content=WELCOME_MESSAGE,
        language=payload.language,
        is_demo_ai=not get_settings().has_real_llm,
        model_label="Harmonia Welcome",
    ))
    db.commit()
    db.refresh(session)
    return {
        "id": session.id,
        "title": session.title,
        "language": session.language,
        "context_topic": session.context_topic,
    }


@router.get("/sessions/{session_id}/messages")
def get_session_messages(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = db.query(AIConversationSession).filter(
        AIConversationSession.id == session_id,
        AIConversationSession.user_id == current_user.id,
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Conversation session not found.")
    msgs = (
        db.query(AIConversationMessage)
        .filter(AIConversationMessage.session_id == session.id, AIConversationMessage.user_id == current_user.id)
        .order_by(AIConversationMessage.created_at.asc(), AIConversationMessage.id.asc())
        .all()
    )
    return {
        "session": {
            "id": session.id,
            "title": session.title,
            "language": session.language,
            "context_topic": session.context_topic,
        },
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "language": m.language,
                "is_demo_ai": m.is_demo_ai,
                "model_label": m.model_label,
                "created_at": m.created_at.isoformat(),
            }
            for m in msgs
        ],
    }


@router.delete("/sessions/{session_id}")
def clear_or_delete_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = db.query(AIConversationSession).filter(
        AIConversationSession.id == session_id,
        AIConversationSession.user_id == current_user.id,
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    db.delete(session)
    db.commit()
    return {"message": "Conversation cleared."}


@router.post("/chat")
async def send_chat_message(
    payload: AIMessageSendRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = None
    if payload.session_id:
        session = db.query(AIConversationSession).filter(
            AIConversationSession.id == payload.session_id,
            AIConversationSession.user_id == current_user.id,
        ).first()
    if not session:
        title_snippet = payload.content.strip()[:42]
        session = AIConversationSession(
            user_id=current_user.id,
            title=title_snippet if len(title_snippet) >= 4 else "Conversation with Harmonia",
            language=payload.language,
            context_topic=payload.context_topic,
        )
        db.add(session)
        db.flush()

    session.language = payload.language

    # Save user message
    user_msg = AIConversationMessage(
        session_id=session.id,
        user_id=current_user.id,
        role="user",
        content=payload.content.strip(),
        language=payload.language,
        is_demo_ai=False,
    )
    db.add(user_msg)
    db.flush()

    # Load consented user context
    ai_pref = db.query(AIConversationPreference).filter(AIConversationPreference.user_id == current_user.id).first()
    profile = current_user.profile
    user_ctx = {"first_name": current_user.full_name.split()[0]}

    if profile and profile.ai_context_consent:
        if not ai_pref or ai_pref.use_cycle_context:
            cycles = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == current_user.id).all()
            cyc_state = estimate_cycle_state(cycles, profile)
            if cyc_state.get("has_cycle_data"):
                user_ctx["cycle_phase"] = cyc_state.get("current_phase")
                user_ctx["cycle_day"] = cyc_state.get("current_cycle_day")
            user_ctx["pcos_status"] = profile.pcos_status
        if not ai_pref or ai_pref.use_mood_context:
            latest_mood = (
                db.query(MoodRecord)
                .filter(MoodRecord.user_id == current_user.id)
                .order_by(MoodRecord.recorded_at.desc())
                .first()
            )
            if latest_mood:
                user_ctx["recent_mood"] = latest_mood.mood
        if not ai_pref or ai_pref.use_nutrition_context:
            user_ctx["dietary_preference"] = profile.dietary_preference

    # Conversation history
    prior_msgs = (
        db.query(AIConversationMessage)
        .filter(AIConversationMessage.session_id == session.id)
        .order_by(AIConversationMessage.created_at.asc(), AIConversationMessage.id.asc())
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in prior_msgs[:-1]]

    ai_result = await generate_ai_reply(
        history=history,
        user_message=payload.content.strip(),
        language=payload.language,
        user_context=user_ctx,
        context_topic=payload.context_topic or session.context_topic,
    )

    assistant_msg = AIConversationMessage(
        session_id=session.id,
        user_id=current_user.id,
        role="assistant",
        content=ai_result["reply"],
        language=ai_result["language"],
        is_demo_ai=ai_result["is_demo_ai"],
        model_label=ai_result["model_label"],
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return {
        "session_id": session.id,
        "user_message": {
            "id": user_msg.id,
            "role": "user",
            "content": user_msg.content,
            "language": user_msg.language,
            "created_at": user_msg.created_at.isoformat(),
        },
        "assistant_message": {
            "id": assistant_msg.id,
            "role": "assistant",
            "content": assistant_msg.content,
            "language": assistant_msg.language,
            "is_demo_ai": assistant_msg.is_demo_ai,
            "model_label": assistant_msg.model_label,
            "created_at": assistant_msg.created_at.isoformat(),
        },
        "crisis_detected": ai_result["crisis_detected"],
    }
