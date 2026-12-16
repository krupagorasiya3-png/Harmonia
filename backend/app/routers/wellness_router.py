from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import ActivityRecord, EnergyRecord, SleepTracking, User, WaterTracking
from ..schemas import (
    ActivityLogRequest,
    EnergyLogRequest,
    SleepLogRequest,
    WaterLogRequest,
    WaterTargetRequest,
)

router = APIRouter(prefix="/api/wellness", tags=["Wellness Tracker"])


@router.get("")
def get_wellness(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    week_start = today - timedelta(days=6)
    profile = current_user.profile
    water_target = profile.daily_water_target_ml if profile else 2250

    water_logs = (
        db.query(WaterTracking)
        .filter(WaterTracking.user_id == current_user.id, WaterTracking.tracked_date >= week_start)
        .order_by(WaterTracking.tracked_date.asc(), WaterTracking.created_at.asc())
        .all()
    )
    sleep_logs = (
        db.query(SleepTracking)
        .filter(SleepTracking.user_id == current_user.id)
        .order_by(SleepTracking.tracked_date.desc(), SleepTracking.created_at.desc())
        .limit(14)
        .all()
    )
    activity_logs = (
        db.query(ActivityRecord)
        .filter(ActivityRecord.user_id == current_user.id)
        .order_by(ActivityRecord.tracked_date.desc(), ActivityRecord.created_at.desc())
        .limit(14)
        .all()
    )
    energy_logs = (
        db.query(EnergyRecord)
        .filter(EnergyRecord.user_id == current_user.id)
        .order_by(EnergyRecord.tracked_date.desc(), EnergyRecord.created_at.desc())
        .limit(14)
        .all()
    )

    today_water_ml = sum(w.amount_ml for w in water_logs if w.tracked_date == today)

    weekly_hydration = []
    for i in range(7):
        d = week_start + timedelta(days=i)
        total = sum(w.amount_ml for w in water_logs if w.tracked_date == d)
        weekly_hydration.append({
            "date": d.isoformat(),
            "day": d.strftime("%a"),
            "amount_ml": total,
            "target_ml": water_target,
        })

    return {
        "hydration": {
            "today_ml": today_water_ml,
            "target_ml": water_target,
            "percent": min(100, int(round((today_water_ml / max(1, water_target)) * 100))),
            "weekly": weekly_hydration,
        },
        "sleep": [
            {
                "id": s.id,
                "tracked_date": s.tracked_date.isoformat(),
                "duration_hours": s.duration_hours,
                "quality": s.quality,
                "quality_score": s.quality_score,
                "notes": s.notes,
                "is_demo_data": s.is_demo_data,
            }
            for s in sleep_logs
        ],
        "activities": [
            {
                "id": a.id,
                "tracked_date": a.tracked_date.isoformat(),
                "activity_type": a.activity_type,
                "duration_minutes": a.duration_minutes,
                "intensity": a.intensity,
                "notes": a.notes,
                "is_demo_data": a.is_demo_data,
            }
            for a in activity_logs
        ],
        "energy": [
            {
                "id": e.id,
                "tracked_date": e.tracked_date.isoformat(),
                "energy_level": e.energy_level,
                "notes": e.notes,
                "is_demo_data": e.is_demo_data,
            }
            for e in energy_logs
        ],
    }


@router.post("/water")
def add_water(
    payload: WaterLogRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = current_user.profile.daily_water_target_ml if current_user.profile else 2250
    row = WaterTracking(
        user_id=current_user.id,
        tracked_date=payload.tracked_date or date.today(),
        amount_ml=payload.amount_ml,
        daily_target_ml=target,
        is_demo_data=False,
    )
    db.add(row)
    db.commit()
    return {"message": f"Added {payload.amount_ml} ml water."}


@router.put("/water/target")
def update_water_target(
    payload: WaterTargetRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.profile:
        current_user.profile.daily_water_target_ml = payload.daily_water_target_ml
        db.commit()
    return {"daily_water_target_ml": payload.daily_water_target_ml}


@router.post("/sleep")
def log_sleep(
    payload: SleepLogRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = SleepTracking(
        user_id=current_user.id,
        tracked_date=payload.tracked_date or date.today(),
        duration_hours=payload.duration_hours,
        quality=payload.quality,
        quality_score=payload.quality_score,
        notes=payload.notes,
        is_demo_data=False,
    )
    db.add(row)
    db.commit()
    return {"message": "Sleep record saved."}


@router.post("/activity")
def log_activity(
    payload: ActivityLogRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = ActivityRecord(
        user_id=current_user.id,
        tracked_date=payload.tracked_date or date.today(),
        activity_type=payload.activity_type,
        duration_minutes=payload.duration_minutes,
        intensity=payload.intensity,
        notes=payload.notes,
        is_demo_data=False,
    )
    db.add(row)
    db.commit()
    return {"message": "Activity logged."}


@router.post("/energy")
def log_energy(
    payload: EnergyLogRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = EnergyRecord(
        user_id=current_user.id,
        tracked_date=payload.tracked_date or date.today(),
        energy_level=payload.energy_level,
        notes=payload.notes,
        is_demo_data=False,
    )
    db.add(row)
    db.commit()
    return {"message": "Energy level saved."}
