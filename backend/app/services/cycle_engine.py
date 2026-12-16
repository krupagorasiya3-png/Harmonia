from datetime import date, timedelta
from typing import Any, Dict, List, Optional
import numpy as np

from ..models import MenstrualCycle, PeriodRecord, UserProfile


def recompute_cycle_metrics(cycles: List[MenstrualCycle]) -> None:
    """
    Recompute cycle_length and period_duration across a user's chronological cycle records.
    Mutates SQLAlchemy objects in place before commit.
    """
    ordered = sorted(cycles, key=lambda c: c.start_date)
    for idx, cyc in enumerate(ordered):
        if cyc.end_date and cyc.end_date >= cyc.start_date:
            cyc.period_duration = (cyc.end_date - cyc.start_date).days + 1
        if idx + 1 < len(ordered):
            diff = (ordered[idx + 1].start_date - cyc.start_date).days
            if 10 <= diff <= 120:
                cyc.cycle_length = diff
            else:
                cyc.cycle_length = None
        else:
            cyc.cycle_length = None


def estimate_cycle_state(
    cycles: List[MenstrualCycle],
    profile: Optional[UserProfile],
    today: Optional[date] = None,
) -> Dict[str, Any]:
    """
    Statistical cycle estimation engine.
    - Uses recency-weighted average + standard deviation via numpy when >=2 completed cycles exist.
    - Handles irregular cycles gracefully by widening the uncertainty window and flagging variability.
    - Never guarantees a period date; always separates confirmed vs estimated dates.
    """
    today = today or date.today()
    ordered = sorted(cycles, key=lambda c: c.start_date)

    default_len = (profile.avg_cycle_length if profile and profile.avg_cycle_length else 28)
    default_period_len = (profile.typical_period_duration if profile and profile.typical_period_duration else 5)

    if not ordered:
        return {
            "has_cycle_data": False,
            "current_cycle_day": None,
            "current_phase": None,
            "phase_description": "Log your last period start date to see cycle estimates.",
            "is_currently_on_period": False,
            "active_cycle_id": None,
            "last_period_start": None,
            "last_period_end": None,
            "estimated_cycle_length": default_len,
            "estimated_period_duration": default_period_len,
            "estimated_next_period_date": None,
            "estimated_window_start": None,
            "estimated_window_end": None,
            "days_until_estimated_period": None,
            "ovulation_estimated_date": None,
            "fertile_window_start": None,
            "fertile_window_end": None,
            "cycle_variability_days": None,
            "is_irregular": False,
            "confidence_level": "none",
            "uncertainty_note": "No menstrual records logged yet.",
            "cycles_recorded_count": 0,
            "cycle_progress_percent": 0,
        }

    latest = ordered[-1]
    completed_lengths = [c.cycle_length for c in ordered if c.cycle_length is not None and 15 <= c.cycle_length <= 90]
    period_durations = [c.period_duration for c in ordered if c.period_duration is not None and 1 <= c.period_duration <= 14]

    if len(completed_lengths) >= 2:
        arr = np.array(completed_lengths, dtype=float)
        # Recency weights: newer cycles carry slightly more weight
        weights = np.linspace(1.0, 2.0, num=len(arr))
        est_length = int(round(float(np.average(arr, weights=weights))))
        std_dev = float(np.std(arr, ddof=1)) if len(arr) > 1 else 2.0
        variability = round(std_dev, 1)
    elif len(completed_lengths) == 1:
        est_length = int(round((completed_lengths[0] * 0.65) + (default_len * 0.35)))
        variability = 3.0
    else:
        est_length = int(default_len)
        variability = 3.5

    est_period_dur = int(round(float(np.mean(period_durations)))) if period_durations else int(default_period_len)
    is_irregular = variability >= 5.0 or (len(completed_lengths) >= 2 and (max(completed_lengths) - min(completed_lengths)) >= 8)

    # Confidence calculation
    if len(completed_lengths) >= 4 and not is_irregular:
        confidence = "moderate-high"
    elif len(completed_lengths) >= 2:
        confidence = "moderate" if not is_irregular else "low-moderate"
    else:
        confidence = "low"

    margin = max(2, min(7, int(round(variability if variability >= 2 else 2))))
    if is_irregular:
        margin = max(margin, 4)

    current_cycle_day = (today - latest.start_date).days + 1
    if current_cycle_day < 1:
        current_cycle_day = 1

    # Check if currently on confirmed period
    is_currently_on_period = False
    if latest.end_date is None and current_cycle_day <= 10:
        is_currently_on_period = True
    elif latest.end_date is not None and latest.start_date <= today <= latest.end_date:
        is_currently_on_period = True

    est_next_start = latest.start_date + timedelta(days=est_length)
    # If overdue, shift projection note cleanly without pretending it started
    days_until = (est_next_start - today).days
    window_start = est_next_start - timedelta(days=margin)
    window_end = est_next_start + timedelta(days=margin)

    # Ovulation & fertile window estimates (only meaningful when cycle length is estimable)
    ovulation_day_offset = max(10, est_length - 14)
    ovulation_est = latest.start_date + timedelta(days=ovulation_day_offset)
    fertile_start = ovulation_est - timedelta(days=4)
    fertile_end = ovulation_est + timedelta(days=1)

    # Phase estimation (cautious if cycle is irregular or very long)
    if is_currently_on_period:
        phase = "Menstrual Phase"
        phase_desc = "Your body is shedding the uterine lining. Gentle rest, warmth, and hydration are especially supportive."
    elif current_cycle_day <= est_period_dur:
        phase = "Menstrual Phase (Estimated)"
        phase_desc = "Early cycle days. Prioritize iron-rich foods, gentle movement, and comfort."
    elif current_cycle_day < ovulation_day_offset - 3:
        phase = "Follicular Phase (Estimated)"
        phase_desc = "Energy often begins lifting gradually during this phase as your body prepares for ovulation."
    elif ovulation_day_offset - 3 <= current_cycle_day <= ovulation_day_offset + 2:
        phase = "Ovulatory Window (Estimated)"
        phase_desc = "Estimated mid-cycle fertile window. Note that ovulation timing can vary significantly, especially with PCOS."
    elif current_cycle_day <= est_length + margin:
        phase = "Luteal Phase (Estimated)"
        phase_desc = "Post-ovulation phase where mood sensitivity, fatigue, or cravings can feel more noticeable."
    else:
        phase = "Extended Cycle (Awaiting Period)"
        phase_desc = "Your current cycle is longer than your previous average. This is common with cycle variability or PCOD/PCOS."

    if is_irregular:
        uncertainty_note = (
            f"Your recorded cycles vary by ~{variability} days. Estimated window: "
            f"{window_start.strftime('%b %d')} – {window_end.strftime('%b %d')} (±{margin} days). "
            "Estimates are statistical guides, not guaranteed dates."
        )
    elif len(completed_lengths) < 2:
        uncertainty_note = (
            f"Based on limited history, estimates carry a ±{margin}-day range "
            f"({window_start.strftime('%b %d')} – {window_end.strftime('%b %d')}). Accuracy improves as you log more cycles."
        )
    else:
        uncertainty_note = (
            f"Estimated window: {window_start.strftime('%b %d')} – {window_end.strftime('%b %d')} "
            f"(±{margin} days based on {len(completed_lengths)} recorded cycles). Not a medical guarantee."
        )

    progress_pct = min(100, max(0, int(round((current_cycle_day / max(1, est_length)) * 100))))

    return {
        "has_cycle_data": True,
        "current_cycle_day": current_cycle_day,
        "current_phase": phase,
        "phase_description": phase_desc,
        "is_currently_on_period": is_currently_on_period,
        "active_cycle_id": latest.id,
        "last_period_start": latest.start_date.isoformat(),
        "last_period_end": latest.end_date.isoformat() if latest.end_date else None,
        "estimated_cycle_length": est_length,
        "estimated_period_duration": est_period_dur,
        "estimated_next_period_date": est_next_start.isoformat(),
        "estimated_window_start": window_start.isoformat(),
        "estimated_window_end": window_end.isoformat(),
        "days_until_estimated_period": days_until,
        "ovulation_estimated_date": ovulation_est.isoformat(),
        "fertile_window_start": fertile_start.isoformat(),
        "fertile_window_end": fertile_end.isoformat(),
        "cycle_variability_days": variability,
        "is_irregular": is_irregular,
        "confidence_level": confidence,
        "uncertainty_note": uncertainty_note,
        "cycles_recorded_count": len(ordered),
        "cycle_progress_percent": progress_pct,
    }
