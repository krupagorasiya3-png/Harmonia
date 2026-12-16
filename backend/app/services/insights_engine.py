from collections import Counter
from datetime import date, timedelta
from typing import Any, Dict, List, Optional, Tuple
import numpy as np

from ..models import (
    ActivityRecord,
    EnergyRecord,
    MenstrualCycle,
    MoodRecord,
    SleepTracking,
    SymptomRecord,
    WaterTracking,
)

POSITIVE_WORDS = {
    "calm", "happy", "peaceful", "grateful", "good", "better", "energized",
    "rested", "hopeful", "relaxed", "joy", "proud", "light", "supported", "gentle",
}
HEAVY_WORDS = {
    "overwhelmed", "anxious", "stressed", "sad", "tired", "exhausted", "pain",
    "cramps", "irritated", "frustrated", "lonely", "heavy", "worried", "cry", "hard",
}


def analyze_journal_sentiment(text: str) -> Tuple[str, float]:
    """
    Lightweight non-clinical lexicon sentiment scoring for reflective journaling.
    Never used as a clinical diagnosis.
    """
    words = [w.strip(".,!?;:\"'()").lower() for w in text.split()]
    if not words:
        return "reflective", 0.0
    pos = sum(1 for w in words if w in POSITIVE_WORDS)
    neg = sum(1 for w in words if w in HEAVY_WORDS)
    total = pos + neg
    if total == 0:
        return "reflective", 0.0
    score = round((pos - neg) / max(1, total), 2)
    if score >= 0.25:
        return "uplifting", score
    if score <= -0.25:
        return "heavy", score
    return "mixed", score


def generate_personalized_insights(
    cycles: List[MenstrualCycle],
    moods: List[MoodRecord],
    symptoms: List[SymptomRecord],
    water_logs: List[WaterTracking],
    sleep_logs: List[SleepTracking],
    energy_logs: List[EnergyRecord],
    activities: List[ActivityRecord],
    daily_water_target_ml: int = 2250,
) -> List[Dict[str, Any]]:
    """
    Generates data-backed wellness insights strictly from user-recorded data.
    Never fabricates history; returns empty list if insufficient data exists.
    Distinguishes correlation from causation.
    """
    insights: List[Dict[str, Any]] = []
    today = date.today()
    last_14 = today - timedelta(days=14)

    # 1. Energy pattern insight (requires >= 3 recent records)
    recent_energy = [e for e in energy_logs if e.tracked_date >= last_14]
    if len(recent_energy) >= 3:
        low_days = [e for e in recent_energy if e.energy_level <= 2]
        avg_e = round(float(np.mean([e.energy_level for e in recent_energy])), 1)
        if len(low_days) >= 3:
            insights.append({
                "id": "low-energy-pattern",
                "category": "energy",
                "title": "Lower Energy Recorded Recently",
                "message": (
                    f"You have recorded lower energy levels (average {avg_e}/5) on {len(low_days)} days recently. "
                    "Consider giving yourself extra time to rest and stay hydrated."
                ),
                "confidence_note": f"Observed across {len(recent_energy)} recorded energy check-ins.",
            })
        elif avg_e >= 3.8:
            insights.append({
                "id": "steady-energy",
                "category": "energy",
                "title": "Steady Energy Trend",
                "message": f"Your recorded energy averaged {avg_e}/5 over your last {len(recent_energy)} check-ins.",
                "confidence_note": "Based on your self-recorded daily energy levels.",
            })

    # 2. Pre-period mood correlation (requires >= 2 cycles and >= 4 mood records)
    if len(cycles) >= 1 and len(moods) >= 4:
        pre_period_moods = []
        for m in moods:
            for c in cycles:
                delta = (c.start_date - m.recorded_date).days
                if 1 <= delta <= 6:
                    pre_period_moods.append(m.mood.lower())
                    break
        if len(pre_period_moods) >= 2:
            counts = Counter(pre_period_moods)
            top_mood, count = counts.most_common(1)[0]
            if top_mood in ("irritated", "stressed", "anxious", "tired", "overwhelmed", "sad"):
                insights.append({
                    "id": "pre-period-mood-pattern",
                    "category": "mood",
                    "title": "Pre-Period Mood Pattern",
                    "message": (
                        f"You have reported feeling {top_mood} on {count} days shortly before your recorded periods. "
                        "Correlation only — gentle emotional check-ins during those days may feel supportive."
                    ),
                    "confidence_note": "Reflects timing overlap in your own mood & period logs, not hormonal measurement.",
                })

    # 3. Cycle variability insight (requires >= 3 cycles with cycle_length)
    completed_lengths = [c.cycle_length for c in cycles if c.cycle_length is not None]
    if len(completed_lengths) >= 3:
        spread = max(completed_lengths) - min(completed_lengths)
        if spread >= 7:
            insights.append({
                "id": "cycle-variability",
                "category": "cycle",
                "title": "Cycle Length Variation Observed",
                "message": (
                    f"Your recorded cycle lengths have varied between {min(completed_lengths)} and {max(completed_lengths)} days "
                    "over your recent cycles. Consider sharing this history with your gynecologist."
                ),
                "confidence_note": f"Calculated from {len(completed_lengths)} completed cycles.",
            })

    # 4. Sleep consistency insight (requires >= 3 logs)
    recent_sleep = [s for s in sleep_logs if s.tracked_date >= last_14]
    if len(recent_sleep) >= 3:
        avg_sleep = round(float(np.mean([s.duration_hours for s in recent_sleep])), 1)
        if avg_sleep < 6.8:
            insights.append({
                "id": "sleep-duration",
                "category": "sleep",
                "title": "Shorter Sleep Window Lately",
                "message": f"Your recorded sleep averaged {avg_sleep} hrs over the last {len(recent_sleep)} entries. A calm wind-down routine may help support rest.",
                "confidence_note": "Based on your self-reported sleep logs.",
            })
        else:
            insights.append({
                "id": "sleep-supportive",
                "category": "sleep",
                "title": "Restorative Sleep Consistency",
                "message": f"You averaged {avg_sleep} hrs of sleep across your last {len(recent_sleep)} logged nights.",
                "confidence_note": "Based on your self-reported sleep logs.",
            })

    # 5. Hydration consistency (requires >= 3 days logged)
    recent_water_by_day: Dict[date, int] = {}
    for w in water_logs:
        if w.tracked_date >= last_14:
            recent_water_by_day[w.tracked_date] = recent_water_by_day.get(w.tracked_date, 0) + w.amount_ml
    if len(recent_water_by_day) >= 3:
        goal_days = sum(1 for total in recent_water_by_day.values() if total >= daily_water_target_ml)
        insights.append({
            "id": "hydration-consistency",
            "category": "hydration",
            "title": "Hydration Progress",
            "message": f"You met your {daily_water_target_ml} ml hydration goal on {goal_days} of your last {len(recent_water_by_day)} tracked days.",
            "confidence_note": "Based on your recorded water intake.",
        })

    # 6. Symptom frequency (requires >= 3 symptoms)
    if len(symptoms) >= 3:
        top_sym, cnt = Counter([s.symptom_name for s in symptoms]).most_common(1)[0]
        if cnt >= 2:
            insights.append({
                "id": "top-symptom",
                "category": "symptoms",
                "title": "Most Frequently Logged Symptom",
                "message": f"'{top_sym}' has been your most frequently recorded symptom ({cnt} times). Keep noting triggers or timing to discuss with your doctor.",
                "confidence_note": "Compiled from your Health Records symptom entries.",
            })

    return insights[:5]
