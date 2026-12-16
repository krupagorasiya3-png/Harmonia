import calendar
from datetime import date, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import MenstrualCycle, PeriodRecord, User
from ..schemas import PeriodDayUpsertRequest, PeriodEndRequest, PeriodStartRequest
from ..services.cycle_engine import estimate_cycle_state, recompute_cycle_metrics

router = APIRouter(prefix="/api/cycles", tags=["Menstrual Cycle"])


@router.get("")
def get_cycles(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cycles = (
        db.query(MenstrualCycle)
        .filter(MenstrualCycle.user_id == current_user.id)
        .order_by(MenstrualCycle.start_date.desc())
        .all()
    )
    summary = estimate_cycle_state(cycles, current_user.profile)

    completed_lengths = [c.cycle_length for c in cycles if c.cycle_length is not None]
    period_durations = [c.period_duration for c in cycles if c.period_duration is not None]

    stats = {
        "average_cycle_length": round(sum(completed_lengths) / len(completed_lengths), 1) if completed_lengths else None,
        "shortest_cycle": min(completed_lengths) if completed_lengths else None,
        "longest_cycle": max(completed_lengths) if completed_lengths else None,
        "average_period_duration": round(sum(period_durations) / len(period_durations), 1) if period_durations else None,
    }

    history = [
        {
            "id": c.id,
            "start_date": c.start_date.isoformat(),
            "end_date": c.end_date.isoformat() if c.end_date else None,
            "cycle_length": c.cycle_length,
            "period_duration": c.period_duration,
            "flow_intensity": c.flow_intensity,
            "notes": c.notes,
            "is_confirmed": c.is_confirmed,
            "is_demo_data": c.is_demo_data,
        }
        for c in cycles
    ]
    return {"summary": summary, "stats": stats, "history": history}


@router.get("/calendar")
def get_calendar_month(
    year: int = Query(default_factory=lambda: date.today().year, ge=2020, le=2035),
    month: int = Query(default_factory=lambda: date.today().month, ge=1, le=12),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    first_day = date(year, month, 1)
    num_days = calendar.monthrange(year, month)[1]
    last_day = date(year, month, num_days)

    cycles = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == current_user.id).all()
    summary = estimate_cycle_state(cycles, current_user.profile)

    period_records = (
        db.query(PeriodRecord)
        .filter(
            PeriodRecord.user_id == current_user.id,
            PeriodRecord.record_date >= first_day,
            PeriodRecord.record_date <= last_day,
        )
        .all()
    )
    record_map = {r.record_date: r for r in period_records}

    # Also build estimated period days & fertile window from summary
    est_period_dates = set()
    if summary.get("estimated_next_period_date"):
        est_start = date.fromisoformat(summary["estimated_next_period_date"])
        est_dur = summary.get("estimated_period_duration") or 5
        for offset in range(est_dur):
            est_period_dates.add(est_start + timedelta(days=offset))

    fertile_dates = set()
    ovulation_date: Optional[date] = None
    if summary.get("fertile_window_start") and summary.get("fertile_window_end"):
        f_start = date.fromisoformat(summary["fertile_window_start"])
        f_end = date.fromisoformat(summary["fertile_window_end"])
        cur = f_start
        while cur <= f_end:
            fertile_dates.add(cur)
            cur += timedelta(days=1)
    if summary.get("ovulation_estimated_date"):
        ovulation_date = date.fromisoformat(summary["ovulation_estimated_date"])

    days = []
    for day_num in range(1, num_days + 1):
        d = date(year, month, day_num)
        rec = record_map.get(d)
        # Fallback: check if date falls inside a confirmed cycle range even if individual day row wasn't created
        in_confirmed_cycle = any(
            c.start_date <= d <= (c.end_date or c.start_date) for c in cycles
        )
        is_confirmed_period = bool(rec) or in_confirmed_cycle
        days.append({
            "date": d.isoformat(),
            "day": day_num,
            "is_confirmed_period": is_confirmed_period,
            "flow_level": rec.flow_level if rec else ("medium" if in_confirmed_cycle else None),
            "pain_level": rec.pain_level if rec else 0,
            "notes": rec.notes if rec else None,
            "is_estimated_period": (not is_confirmed_period) and (d in est_period_dates),
            "is_estimated_fertile": (not is_confirmed_period) and (d in fertile_dates),
            "is_estimated_ovulation": (not is_confirmed_period) and (ovulation_date == d),
        })

    return {"year": year, "month": month, "days": days, "summary": summary}


@router.post("/period-start")
def confirm_period_start(
    payload: PeriodStartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.start_date > date.today() + timedelta(days=1):
        raise HTTPException(status_code=400, detail="Period start date cannot be far in the future.")

    existing = (
        db.query(MenstrualCycle)
        .filter(MenstrualCycle.user_id == current_user.id, MenstrualCycle.start_date == payload.start_date)
        .first()
    )
    if existing:
        existing.flow_intensity = payload.flow_intensity
        if payload.notes:
            existing.notes = payload.notes
        cyc = existing
    else:
        cyc = MenstrualCycle(
            user_id=current_user.id,
            start_date=payload.start_date,
            flow_intensity=payload.flow_intensity,
            notes=payload.notes,
            is_confirmed=True,
            is_demo_data=False,
        )
        db.add(cyc)
        db.flush()

    day_rec = (
        db.query(PeriodRecord)
        .filter(PeriodRecord.user_id == current_user.id, PeriodRecord.record_date == payload.start_date)
        .first()
    )
    if not day_rec:
        db.add(PeriodRecord(
            user_id=current_user.id,
            cycle_id=cyc.id,
            record_date=payload.start_date,
            flow_level="medium" if payload.flow_intensity == "moderate" else (payload.flow_intensity or "medium"),
            is_confirmed=True,
        ))

    all_cycles = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == current_user.id).all()
    recompute_cycle_metrics(all_cycles)
    db.commit()

    return {"message": "Period start date confirmed and cycle predictions updated.", "cycle_id": cyc.id}


@router.post("/period-end")
def confirm_period_end(
    payload: PeriodEndRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.cycle_id:
        cyc = db.query(MenstrualCycle).filter(
            MenstrualCycle.id == payload.cycle_id,
            MenstrualCycle.user_id == current_user.id,
        ).first()
    else:
        cyc = (
            db.query(MenstrualCycle)
            .filter(MenstrualCycle.user_id == current_user.id)
            .order_by(MenstrualCycle.start_date.desc())
            .first()
        )

    if not cyc:
        raise HTTPException(status_code=404, detail="No active cycle found. Please record period start first.")
    if payload.end_date < cyc.start_date:
        raise HTTPException(status_code=400, detail="End date cannot be earlier than period start date.")
    if (payload.end_date - cyc.start_date).days > 20:
        raise HTTPException(status_code=400, detail="Period span exceeds 20 days; please check the dates.")

    cyc.end_date = payload.end_date
    if payload.notes:
        cyc.notes = payload.notes

    # Fill daily PeriodRecord rows across start_date..end_date
    cur = cyc.start_date
    while cur <= payload.end_date:
        existing_rec = (
            db.query(PeriodRecord)
            .filter(PeriodRecord.user_id == current_user.id, PeriodRecord.record_date == cur)
            .first()
        )
        if not existing_rec:
            db.add(PeriodRecord(
                user_id=current_user.id,
                cycle_id=cyc.id,
                record_date=cur,
                flow_level="medium",
                is_confirmed=True,
            ))
        cur += timedelta(days=1)

    all_cycles = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == current_user.id).all()
    recompute_cycle_metrics(all_cycles)
    db.commit()

    return {"message": "Period end date saved and cycle history updated.", "period_duration": cyc.period_duration}


@router.post("/day")
def upsert_period_day(
    payload: PeriodDayUpsertRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = (
        db.query(PeriodRecord)
        .filter(PeriodRecord.user_id == current_user.id, PeriodRecord.record_date == payload.record_date)
        .first()
    )

    if payload.flow_level == "none":
        if existing:
            db.delete(existing)
            db.commit()
        return {"message": "Period day record removed."}

    if existing:
        existing.flow_level = payload.flow_level
        existing.pain_level = payload.pain_level
        existing.notes = payload.notes
    else:
        # Associate with nearest preceding cycle within 14 days, or create a new cycle if none
        nearest = (
            db.query(MenstrualCycle)
            .filter(
                MenstrualCycle.user_id == current_user.id,
                MenstrualCycle.start_date <= payload.record_date,
                MenstrualCycle.start_date >= payload.record_date - timedelta(days=12),
            )
            .order_by(MenstrualCycle.start_date.desc())
            .first()
        )
        if not nearest:
            nearest = MenstrualCycle(
                user_id=current_user.id,
                start_date=payload.record_date,
                end_date=payload.record_date,
                flow_intensity="moderate",
                is_confirmed=True,
            )
            db.add(nearest)
            db.flush()
        elif not nearest.end_date or payload.record_date > nearest.end_date:
            nearest.end_date = payload.record_date

        db.add(PeriodRecord(
            user_id=current_user.id,
            cycle_id=nearest.id,
            record_date=payload.record_date,
            flow_level=payload.flow_level,
            pain_level=payload.pain_level,
            notes=payload.notes,
            is_confirmed=True,
        ))

    all_cycles = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == current_user.id).all()
    recompute_cycle_metrics(all_cycles)
    db.commit()
    return {"message": "Period day record saved."}
