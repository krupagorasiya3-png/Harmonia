from collections import Counter
from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import JournalEntry, MenstrualCycle, MoodRecord, SymptomRecord, User
from ..schemas import JournalCreateRequest, MoodCreateRequest
from ..services.insights_engine import analyze_journal_sentiment

router = APIRouter(prefix="/api/mood", tags=["Mood & Journal"])


@router.get("")
def get_mood_and_journal(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    moods = (
        db.query(MoodRecord)
        .filter(MoodRecord.user_id == current_user.id)
        .order_by(MoodRecord.recorded_date.desc(), MoodRecord.recorded_at.desc())
        .all()
    )
    journals = (
        db.query(JournalEntry)
        .filter(JournalEntry.user_id == current_user.id)
        .order_by(JournalEntry.entry_date.desc(), JournalEntry.created_at.desc())
        .all()
    )
    cycles = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == current_user.id).all()
    symptoms = db.query(SymptomRecord).filter(SymptomRecord.user_id == current_user.id).all()

    today = date.today()
    last_7 = today - timedelta(days=6)
    last_30 = today - timedelta(days=29)

    # Weekly distribution
    weekly_counts = Counter(m.mood for m in moods if m.recorded_date >= last_7)
    weekly_distribution = [{"mood": k.title(), "count": v} for k, v in weekly_counts.items()]

    # Monthly trend (by date)
    mood_score_map = {
        "happy": 5, "calm": 4, "tired": 3, "stressed": 2,
        "anxious": 2, "irritated": 2, "sad": 2, "overwhelmed": 1,
    }
    monthly_moods = [m for m in moods if m.recorded_date >= last_30]
    monthly_trend = [
        {
            "date": m.recorded_date.isoformat(),
            "label": m.recorded_date.strftime("%b %d"),
            "mood": m.mood.title(),
            "intensity": m.intensity,
            "positivity_score": mood_score_map.get(m.mood.lower(), 3),
        }
        for m in reversed(monthly_moods)
    ]

    # Symptom comparison on same dates
    sym_by_date = {}
    for s in symptoms:
        sym_by_date.setdefault(s.recorded_date, []).append(s.symptom_name)

    symptom_mood_pairs = []
    for m in moods[:20]:
        if m.recorded_date in sym_by_date:
            symptom_mood_pairs.append({
                "date": m.recorded_date.isoformat(),
                "mood": m.mood.title(),
                "symptoms": sym_by_date[m.recorded_date],
            })

    # Recurring patterns (strictly requires sufficient data)
    patterns = []
    if len(cycles) >= 1 and len(moods) >= 4:
        pre_period = []
        for m in moods:
            for c in cycles:
                delta = (c.start_date - m.recorded_date).days
                if 1 <= delta <= 6:
                    pre_period.append(m.mood.lower())
                    break
        if len(pre_period) >= 2:
            top_m, cnt = Counter(pre_period).most_common(1)[0]
            patterns.append(
                f"You have reported feeling {top_m} on {cnt} days shortly before your recorded periods."
            )
    if len(moods) >= 5:
        top_overall, cnt_overall = Counter(m.mood for m in moods).most_common(1)[0]
        patterns.append(
            f"Your most frequently logged mood across {len(moods)} entries is '{top_overall.title()}' ({cnt_overall} check-ins)."
        )

    return {
        "moods": [
            {
                "id": m.id,
                "mood": m.mood,
                "intensity": m.intensity,
                "tags": m.tags or [],
                "recorded_date": m.recorded_date.isoformat(),
                "is_demo_data": m.is_demo_data,
            }
            for m in moods
        ],
        "journals": [
            {
                "id": j.id,
                "title": j.title,
                "content": j.content,
                "tags": j.tags or [],
                "sentiment_label": j.sentiment_label,
                "sentiment_score": j.sentiment_score,
                "entry_date": j.entry_date.isoformat(),
                "is_demo_data": j.is_demo_data,
            }
            for j in journals
        ],
        "analytics": {
            "weekly_distribution": weekly_distribution,
            "monthly_trend": monthly_trend,
            "symptom_comparisons": symptom_mood_pairs[:6],
            "patterns": patterns,
        },
    }


@router.post("")
def log_mood(
    payload: MoodCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec_date = payload.recorded_date or date.today()
    mr = MoodRecord(
        user_id=current_user.id,
        mood=payload.mood.strip().lower(),
        intensity=payload.intensity,
        tags=payload.tags,
        recorded_date=rec_date,
        is_demo_data=False,
    )
    db.add(mr)
    db.flush()

    journal_obj = None
    if payload.journal_content and payload.journal_content.strip():
        s_label, s_score = analyze_journal_sentiment(payload.journal_content)
        journal_obj = JournalEntry(
            user_id=current_user.id,
            mood_record_id=mr.id,
            title=(payload.journal_title or f"{payload.mood.title()} reflection").strip(),
            content=payload.journal_content.strip(),
            tags=payload.tags,
            sentiment_label=s_label,
            sentiment_score=s_score,
            entry_date=rec_date,
            is_private=True,
            is_demo_data=False,
        )
        db.add(journal_obj)

    db.commit()
    db.refresh(mr)
    return {"message": "Mood check-in saved.", "mood_id": mr.id}


@router.post("/journal")
def create_journal_entry(
    payload: JournalCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    s_label, s_score = analyze_journal_sentiment(payload.content)
    entry = JournalEntry(
        user_id=current_user.id,
        mood_record_id=payload.mood_record_id,
        title=(payload.title or "Personal Reflection").strip(),
        content=payload.content.strip(),
        tags=payload.tags,
        sentiment_label=s_label,
        sentiment_score=s_score,
        entry_date=payload.entry_date or date.today(),
        is_private=True,
        is_demo_data=False,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return {
        "message": "Journal entry saved privately.",
        "id": entry.id,
        "sentiment_label": s_label,
    }


@router.delete("/journal/{entry_id}")
def delete_journal_entry(
    entry_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = db.query(JournalEntry).filter(
        JournalEntry.id == entry_id,
        JournalEntry.user_id == current_user.id,
    ).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found.")
    db.delete(entry)
    db.commit()
    return {"message": "Journal entry deleted."}
