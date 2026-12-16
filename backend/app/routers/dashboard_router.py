from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import (
    ActivityRecord,
    EnergyRecord,
    MedicineReminder,
    MenstrualCycle,
    MoodRecord,
    Notification,
    SleepTracking,
    SymptomRecord,
    User,
    WaterTracking,
)
from ..services.cycle_engine import estimate_cycle_state
from ..services.insights_engine import generate_personalized_insights

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("")
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    week_start = today - timedelta(days=6)
    profile = current_user.profile
    water_target = profile.daily_water_target_ml if profile else 2250

    cycles = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == current_user.id).all()
    cycle_summary = estimate_cycle_state(cycles, profile, today=today)

    # Today's wellness
    today_mood = (
        db.query(MoodRecord)
        .filter(MoodRecord.user_id == current_user.id, MoodRecord.recorded_date == today)
        .order_by(MoodRecord.recorded_at.desc())
        .first()
    )
    today_water_rows = (
        db.query(WaterTracking)
        .filter(WaterTracking.user_id == current_user.id, WaterTracking.tracked_date == today)
        .all()
    )
    today_water_ml = sum(r.amount_ml for r in today_water_rows)

    today_sleep = (
        db.query(SleepTracking)
        .filter(SleepTracking.user_id == current_user.id, SleepTracking.tracked_date == today)
        .order_by(SleepTracking.created_at.desc())
        .first()
    )
    today_activities = (
        db.query(ActivityRecord)
        .filter(ActivityRecord.user_id == current_user.id, ActivityRecord.tracked_date == today)
        .all()
    )
    today_activity_mins = sum(a.duration_minutes for a in today_activities)
    today_energy = (
        db.query(EnergyRecord)
        .filter(EnergyRecord.user_id == current_user.id, EnergyRecord.tracked_date == today)
        .order_by(EnergyRecord.created_at.desc())
        .first()
    )

    # Progress score (based on tracked pillars today)
    pillars = 0
    if today_mood:
        pillars += 1
    if today_water_ml >= water_target * 0.6:
        pillars += 1
    if today_sleep:
        pillars += 1
    if today_activity_mins > 0:
        pillars += 1
    wellness_progress_pct = int(round((pillars / 4) * 100))

    # Weekly Wellness Series (7 days)
    water_week = db.query(WaterTracking).filter(WaterTracking.user_id == current_user.id, WaterTracking.tracked_date >= week_start).all()
    sleep_week = db.query(SleepTracking).filter(SleepTracking.user_id == current_user.id, SleepTracking.tracked_date >= week_start).all()
    act_week = db.query(ActivityRecord).filter(ActivityRecord.user_id == current_user.id, ActivityRecord.tracked_date >= week_start).all()
    mood_week = db.query(MoodRecord).filter(MoodRecord.user_id == current_user.id, MoodRecord.recorded_date >= week_start).all()
    energy_all = db.query(EnergyRecord).filter(EnergyRecord.user_id == current_user.id).all()
    symptoms_all = db.query(SymptomRecord).filter(SymptomRecord.user_id == current_user.id).all()
    moods_all = db.query(MoodRecord).filter(MoodRecord.user_id == current_user.id).all()

    mood_score_map = {
        "happy": 5, "calm": 4, "tired": 3, "stressed": 2,
        "anxious": 2, "irritated": 2, "sad": 2, "overwhelmed": 1,
    }
    weekly_series = []
    for i in range(7):
        d = week_start + timedelta(days=i)
        d_water = sum(w.amount_ml for w in water_week if w.tracked_date == d)
        d_sleep_list = [s.duration_hours for s in sleep_week if s.tracked_date == d]
        d_sleep = round(sum(d_sleep_list) / len(d_sleep_list), 1) if d_sleep_list else 0
        d_act = sum(a.duration_minutes for a in act_week if a.tracked_date == d)
        d_mood_list = [mood_score_map.get(m.mood.lower(), 3) for m in mood_week if m.recorded_date == d]
        d_mood_score = round(sum(d_mood_list) / len(d_mood_list), 1) if d_mood_list else None
        weekly_series.append({
            "date": d.isoformat(),
            "day": d.strftime("%a"),
            "water_ml": d_water,
            "water_liters": round(d_water / 1000, 2),
            "sleep_hours": d_sleep,
            "activity_minutes": d_act,
            "mood_score": d_mood_score,
        })

    insights = generate_personalized_insights(
        cycles=cycles,
        moods=moods_all,
        symptoms=symptoms_all,
        water_logs=water_week,
        sleep_logs=sleep_week,
        energy_logs=energy_all,
        activities=act_week,
        daily_water_target_ml=water_target,
    )

    unread_notifications = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read == False)
        .count()
    )

    pending_medicines = (
        db.query(MedicineReminder)
        .filter(MedicineReminder.user_id == current_user.id, MedicineReminder.taken_today == False)
        .count()
    )

    return {
        "today_date": today.isoformat(),
        "is_demo_account": current_user.is_demo,
        "cycle_overview": cycle_summary,
        "today_wellness": {
            "mood": today_mood.mood if today_mood else None,
            "mood_intensity": today_mood.intensity if today_mood else None,
            "water_ml": today_water_ml,
            "water_target_ml": water_target,
            "sleep_hours": today_sleep.duration_hours if today_sleep else None,
            "sleep_quality": today_sleep.quality if today_sleep else None,
            "activity_minutes": today_activity_mins,
            "activity_label": today_activities[-1].activity_type if today_activities else None,
            "energy_level": today_energy.energy_level if today_energy else None,
            "progress_percent": wellness_progress_pct,
        },
        "weekly_summary": weekly_series,
        "personalized_insights": insights,
        "unread_notifications": unread_notifications,
        "pending_medicines": pending_medicines,
    }
