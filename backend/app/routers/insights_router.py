from collections import Counter
from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import (
    ActivityRecord,
    EnergyRecord,
    MenstrualCycle,
    MoodRecord,
    SleepTracking,
    SymptomRecord,
    User,
    WaterTracking,
)
from ..services.insights_engine import generate_personalized_insights

router = APIRouter(prefix="/api/insights", tags=["Health Insights"])


@router.get("")
def get_health_insights(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    last_30 = today - timedelta(days=29)
    profile = current_user.profile
    water_target = profile.daily_water_target_ml if profile else 2250

    cycles = (
        db.query(MenstrualCycle)
        .filter(MenstrualCycle.user_id == current_user.id)
        .order_by(MenstrualCycle.start_date.asc())
        .all()
    )
    moods = db.query(MoodRecord).filter(MoodRecord.user_id == current_user.id).order_by(MoodRecord.recorded_date.asc()).all()
    symptoms = db.query(SymptomRecord).filter(SymptomRecord.user_id == current_user.id).all()
    water_logs = db.query(WaterTracking).filter(WaterTracking.user_id == current_user.id).all()
    sleep_logs = db.query(SleepTracking).filter(SleepTracking.user_id == current_user.id).order_by(SleepTracking.tracked_date.asc()).all()
    energy_logs = db.query(EnergyRecord).filter(EnergyRecord.user_id == current_user.id).order_by(EnergyRecord.tracked_date.asc()).all()
    activities = db.query(ActivityRecord).filter(ActivityRecord.user_id == current_user.id).all()

    cycle_trends = [
        {
            "label": c.start_date.strftime("%b %d"),
            "cycle_length": c.cycle_length,
            "period_duration": c.period_duration,
        }
        for c in cycles
        if c.cycle_length is not None or c.period_duration is not None
    ]

    sym_counts = Counter(s.symptom_name for s in symptoms)
    symptom_frequency = [{"symptom": k, "count": v} for k, v in sym_counts.most_common(8)]

    mood_counts = Counter(m.mood.title() for m in moods)
    mood_patterns = [{"mood": k, "count": v} for k, v in mood_counts.items()]

    sleep_energy_trends = []
    energy_by_date = {e.tracked_date: e.energy_level for e in energy_logs}
    sleep_by_date = {s.tracked_date: s.duration_hours for s in sleep_logs}
    all_dates = sorted(set(list(energy_by_date.keys()) + list(sleep_by_date.keys())))[-14:]
    for d in all_dates:
        sleep_energy_trends.append({
            "date": d.isoformat(),
            "label": d.strftime("%b %d"),
            "sleep_hours": sleep_by_date.get(d),
            "energy_level": energy_by_date.get(d),
        })

    # Hydration consistency (last 14 days)
    water_by_date = {}
    for w in water_logs:
        water_by_date[w.tracked_date] = water_by_date.get(w.tracked_date, 0) + w.amount_ml
    hydration_trends = [
        {
            "label": d.strftime("%b %d"),
            "amount_ml": amt,
            "target_ml": water_target,
        }
        for d, amt in sorted(water_by_date.items())[-14:]
    ]

    # 28-day calendar heatmap (wellness activity & mood check-ins)
    heatmap = []
    mood_dates = {m.recorded_date: m.mood for m in moods}
    sym_dates = Counter(s.recorded_date for s in symptoms)
    for offset in range(27, -1, -1):
        d = today - timedelta(days=offset)
        score = 0
        if d in mood_dates:
            score += 1
        if water_by_date.get(d, 0) >= water_target * 0.7:
            score += 1
        if d in sleep_by_date:
            score += 1
        heatmap.append({
            "date": d.isoformat(),
            "day_label": d.strftime("%d"),
            "month_label": d.strftime("%b"),
            "intensity": score,  # 0..3
            "mood": mood_dates.get(d),
            "symptoms_count": sym_dates.get(d, 0),
        })

    insights = generate_personalized_insights(
        cycles=cycles,
        moods=moods,
        symptoms=symptoms,
        water_logs=water_logs,
        sleep_logs=sleep_logs,
        energy_logs=energy_logs,
        activities=activities,
        daily_water_target_ml=water_target,
    )

    completed_lengths = [c.cycle_length for c in cycles if c.cycle_length]
    avg_sleep = round(sum(s.duration_hours for s in sleep_logs) / len(sleep_logs), 1) if sleep_logs else None
    avg_energy = round(sum(e.energy_level for e in energy_logs) / len(energy_logs), 1) if energy_logs else None

    monthly_report = {
        "period_label": f"{last_30.strftime('%b %d')} – {today.strftime('%b %d, %Y')}",
        "cycles_logged": len(cycles),
        "avg_cycle_length": round(sum(completed_lengths) / len(completed_lengths), 1) if completed_lengths else None,
        "mood_checkins": len([m for m in moods if m.recorded_date >= last_30]),
        "symptoms_logged": len([s for s in symptoms if s.recorded_date >= last_30]),
        "avg_sleep_hours": avg_sleep,
        "avg_energy_level": avg_energy,
        "correlation_disclaimer": (
            "Harmonia summarizes statistical overlaps across your self-recorded entries. "
            "Observed correlations do not establish medical causation, and this platform does not measure or infer hormone levels."
        ),
    }

    return {
        "cycle_trends": cycle_trends,
        "symptom_frequency": symptom_frequency,
        "mood_patterns": mood_patterns,
        "sleep_energy_trends": sleep_energy_trends,
        "hydration_trends": hydration_trends,
        "heatmap": heatmap,
        "insights": insights,
        "monthly_report": monthly_report,
    }
