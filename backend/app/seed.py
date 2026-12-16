from datetime import date, datetime, timedelta, timezone
from sqlalchemy.orm import Session

from .auth import hash_password
from .models import (
    AIConversationMessage,
    AIConversationPreference,
    AIConversationSession,
    ActivityRecord,
    DoctorAppointment,
    EnergyRecord,
    JournalEntry,
    MealRecord,
    MedicineReminder,
    MenstrualCycle,
    MoodRecord,
    Notification,
    NutritionPlan,
    PartnerConnection,
    PartnerSharingPermission,
    PeriodRecord,
    SleepTracking,
    SymptomRecord,
    User,
    UserProfile,
    WaterTracking,
)
from .services.cycle_engine import recompute_cycle_metrics
from .services.insights_engine import analyze_journal_sentiment
from .services.nutrition_catalog import build_grocery_list, pick_weekly_meals

DEMO_EMAIL = "ananya.demo@harmonia.health"
PARTNER_DEMO_EMAIL = "arjun.partner@harmonia.health"


def seed_demo_data(db: Session) -> None:
    """
    Idempotently seeds realistic demonstration accounts & health records.
    All demo records are tagged with is_demo_data=True so UI can clearly label them.
    """
    existing = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if existing:
        return

    today = date.today()
    now = datetime.now(timezone.utc)

    # 1. Demo primary user: Ananya Sharma
    ananya = User(
        full_name="Ananya Sharma",
        email=DEMO_EMAIL,
        hashed_password=hash_password("HarmoniaDemo2026!"),
        role="user",
        is_demo=True,
        onboarding_completed=True,
    )
    db.add(ananya)
    db.flush()

    profile = UserProfile(
        user_id=ananya.id,
        age=26,
        preferred_language="en",
        dietary_preference="vegetarian",
        wellness_goals=["Manage PCOD/PCOS gently", "Track cycle patterns", "Improve emotional balance", "Better sleep"],
        avg_cycle_length=31,
        typical_period_duration=5,
        pcos_status="diagnosed",
        optional_symptoms=["Mild cramps", "Afternoon fatigue", "Bloating"],
        allergies=["Peanuts"],
        dietary_restrictions=["No overly restrictive diets"],
        daily_water_target_ml=2250,
        daily_sleep_target_hours=8.0,
        notifications_enabled=True,
        period_reminders=True,
        medicine_reminders_enabled=True,
        wellness_nudges=True,
        privacy_analytics_consent=True,
        ai_context_consent=True,
    )
    db.add(profile)

    ai_pref = AIConversationPreference(
        user_id=ananya.id,
        preferred_language="en",
        tone="warm_empathetic",
        use_cycle_context=True,
        use_mood_context=True,
        use_nutrition_context=True,
    )
    db.add(ai_pref)

    # 2. Demo partner user: Arjun Mehta (optional connection)
    arjun = db.query(User).filter(User.email == PARTNER_DEMO_EMAIL).first()
    if not arjun:
        arjun = User(
            full_name="Arjun Mehta",
            email=PARTNER_DEMO_EMAIL,
            hashed_password=hash_password("PartnerDemo2026!"),
            role="partner",
            is_demo=True,
            onboarding_completed=True,
        )
        db.add(arjun)
        db.flush()
        db.add(UserProfile(user_id=arjun.id, preferred_language="en"))
        db.add(AIConversationPreference(user_id=arjun.id, preferred_language="en"))

    # 3. Menstrual Cycles (4 realistic cycles showing gentle PCOS variability)
    cycle_specs = [
        (today - timedelta(days=116), 5, "moderate", "Normal start, mild cramps on Day 1-2"),
        (today - timedelta(days=85), 5, "moderate", "Slightly longer cycle after travel"),
        (today - timedelta(days=51), 4, "light", "Lighter flow with steady rest"),
        (today - timedelta(days=22), 5, "moderate", "Current cycle — Day 1-2 needed warm compress"),
    ]
    cycles = []
    for start_d, dur, flow, note in cycle_specs:
        end_d = start_d + timedelta(days=dur - 1)
        cyc = MenstrualCycle(
            user_id=ananya.id,
            start_date=start_d,
            end_date=end_d,
            flow_intensity=flow,
            notes=note,
            is_confirmed=True,
            is_demo_data=True,
        )
        db.add(cyc)
        cycles.append(cyc)
    db.flush()
    recompute_cycle_metrics(cycles)

    # Granular period day records
    for cyc in cycles:
        dur = cyc.period_duration or 5
        for offset in range(dur):
            flow_lvl = "heavy" if offset == 1 else ("medium" if offset in (0, 2) else "light")
            pain_lvl = 3 if offset == 0 else (2 if offset == 1 else 0)
            db.add(PeriodRecord(
                user_id=ananya.id,
                cycle_id=cyc.id,
                record_date=cyc.start_date + timedelta(days=offset),
                flow_level=flow_lvl,
                pain_level=pain_lvl,
                is_confirmed=True,
                is_demo_data=True,
            ))

    # 4. Mood Records & Journal Entries (past 14 days + pre-period pattern around day -25..-23)
    mood_schedule = [
        (today - timedelta(days=25), "irritated", 4, ["Pre-period", "Work"], "Felt easily irritated ahead of my period", "Small tasks felt overwhelming today. Reminded myself to slow down and hydrate."),
        (today - timedelta(days=24), "tired", 4, ["Pre-period", "Sleep"], "Heavy eyelids in the afternoon", "Could tell my period was near. Went to bed early with warm chamomile tea."),
        (today - timedelta(days=22), "tired", 3, ["Cycle Day 1", "Rest"], "Period started today", "Took a warm water bag and kept work light. Glad I tracked it early."),
        (today - timedelta(days=14), "calm", 3, ["Follicular", "Yoga"], "Gentle morning stretch", "Woke up feeling noticeably clearer after 20 minutes of restorative yoga."),
        (today - timedelta(days=11), "happy", 4, ["Friends", "Walk"], "Evening walk with family", "Fresh air and a balanced dinner lifted my mood."),
        (today - timedelta(days=8), "calm", 4, ["Focus", "Hydration"], "Steady workday", "Kept a water bottle beside me all day and avoided skipping lunch."),
        (today - timedelta(days=6), "stressed", 3, ["Deadlines"], "Tight project schedule", "Work felt busy, so I took a 5-minute breathing pause between meetings."),
        (today - timedelta(days=4), "anxious", 3, ["Overthinking"], "Restless evening", "Noticed racing thoughts before sleep. Journaling helped quiet my mind."),
        (today - timedelta(days=2), "tired", 4, ["Luteal", "Low Energy"], "Afternoon energy dip", "Felt drained around 4 PM. Had roasted chana and took a short break."),
        (today - timedelta(days=1), "irritated", 3, ["Luteal", "PMS"], "Feeling more sensitive", "Noticed mild irritability again ahead of my estimated period window."),
        (today, "calm", 3, ["Morning check-in", "Self-care"], "Taking today gently", "Starting the morning calmly with warm vegetable poha and tea."),
    ]
    for d, mood_val, intensity, tags, j_title, j_content in mood_schedule:
        mr = MoodRecord(
            user_id=ananya.id,
            mood=mood_val,
            intensity=intensity,
            tags=tags,
            recorded_date=d,
            recorded_at=datetime.combine(d, datetime.min.time(), tzinfo=timezone.utc) + timedelta(hours=9),
            is_demo_data=True,
        )
        db.add(mr)
        db.flush()
        s_label, s_score = analyze_journal_sentiment(j_content)
        db.add(JournalEntry(
            user_id=ananya.id,
            mood_record_id=mr.id,
            title=j_title,
            content=j_content,
            tags=tags,
            sentiment_label=s_label,
            sentiment_score=s_score,
            entry_date=d,
            is_private=True,
            is_demo_data=True,
        ))

    # 5. Symptoms
    symptom_list = [
        (today - timedelta(days=22), "Lower Abdominal Cramps", 3, "Day 1 cramps, eased with heat pad"),
        (today - timedelta(days=21), "Fatigue", 3, "Needed extra rest"),
        (today - timedelta(days=10), "Mild Bloating", 2, "After late dinner"),
        (today - timedelta(days=3), "Fatigue", 3, "Mid-afternoon dip"),
        (today - timedelta(days=2), "Mild Bloating", 2, "Luteal phase bloating"),
        (today - timedelta(days=1), "Breast Tenderness", 2, "Mild sensitivity"),
    ]
    for d, s_name, sev, note in symptom_list:
        db.add(SymptomRecord(
            user_id=ananya.id,
            symptom_name=s_name,
            severity=sev,
            recorded_date=d,
            notes=note,
            is_demo_data=True,
        ))

    # 6. Water, Sleep, Activity, Energy (last 7 days)
    water_amounts = [1750, 2250, 2000, 2500, 1800, 2250, 1250]  # today = 1250ml so user can add more
    sleep_hours = [7.2, 6.5, 7.8, 8.1, 6.8, 7.5, 7.4]
    sleep_qualities = [("good", 4), ("fair", 3), ("restful", 5), ("restful", 5), ("fair", 3), ("good", 4), ("good", 4)]
    activity_specs = [
        ("yoga", 25, "gentle"),
        ("walking", 35, "moderate"),
        ("walking", 30, "moderate"),
        ("exercise", 40, "moderate"),
        ("yoga", 20, "gentle"),
        ("walking", 45, "moderate"),
        ("yoga", 20, "gentle"),
    ]
    energy_levels = [3, 2, 4, 4, 2, 2, 3]  # includes 3 low-energy days (<=2) for real insight!

    for idx in range(7):
        d = today - timedelta(days=6 - idx)
        db.add(WaterTracking(
            user_id=ananya.id,
            tracked_date=d,
            amount_ml=water_amounts[idx],
            daily_target_ml=2250,
            is_demo_data=True,
        ))
        q_label, q_score = sleep_qualities[idx]
        db.add(SleepTracking(
            user_id=ananya.id,
            tracked_date=d,
            duration_hours=sleep_hours[idx],
            quality=q_label,
            quality_score=q_score,
            is_demo_data=True,
        ))
        a_type, a_mins, a_int = activity_specs[idx]
        db.add(ActivityRecord(
            user_id=ananya.id,
            tracked_date=d,
            activity_type=a_type,
            duration_minutes=a_mins,
            intensity=a_int,
            is_demo_data=True,
        ))
        db.add(EnergyRecord(
            user_id=ananya.id,
            tracked_date=d,
            energy_level=energy_levels[idx],
            is_demo_data=True,
        ))

    # 7. Nutrition Plan (with Vegetable Poha, Dal/rice/vegetables/curd, Roasted Chana, Vegetable Khichdi)
    monday = today - timedelta(days=today.weekday())
    planned_meals = pick_weekly_meals("vegetarian", [], monday)
    grocery = build_grocery_list(planned_meals)
    plan = NutritionPlan(
        user_id=ananya.id,
        title="Balanced Everyday Nourishment (Demo Plan)",
        dietary_type="vegetarian",
        week_start_date=monday,
        grocery_items=grocery,
        is_active=True,
        is_demo_data=True,
    )
    db.add(plan)
    db.flush()

    for m in planned_meals:
        completed = m["meal_date"] < today or (m["meal_date"] == today and m["meal_slot"] == "breakfast")
        db.add(MealRecord(
            user_id=ananya.id,
            plan_id=plan.id,
            meal_date=m["meal_date"],
            day_of_week=m["day_of_week"],
            meal_slot=m["meal_slot"],
            meal_name=m["meal_name"],
            description=m["description"],
            ingredients=m["ingredients"],
            protein_grams=m["protein_grams"],
            fibre_grams=m["fibre_grams"],
            prep_time_minutes=m["prep_time_minutes"],
            tags=m["tags"],
            is_completed=completed,
            is_favorite=(m["meal_slot"] == "breakfast"),
            is_demo_data=True,
        ))

    # 8. Medicine Reminders & Doctor Appointments
    db.add_all([
        MedicineReminder(
            user_id=ananya.id,
            medicine_name="Myo-Inositol + Folate (Doctor Prescribed)",
            dosage="1 sachet in water",
            schedule_time="08:30 AM",
            frequency="Daily after breakfast",
            reminder_enabled=True,
            taken_today=True,
            last_taken_at=now,
            notes="Prescribed by Dr. Kavita Rao",
            is_demo_data=True,
        ),
        MedicineReminder(
            user_id=ananya.id,
            medicine_name="Vitamin D3 Supplement",
            dosage="1000 IU",
            schedule_time="01:30 PM",
            frequency="Daily with lunch",
            reminder_enabled=True,
            taken_today=False,
            notes="Take with a meal containing healthy fats",
            is_demo_data=True,
        ),
    ])

    db.add(DoctorAppointment(
        user_id=ananya.id,
        doctor_name="Dr. Kavita Rao",
        specialty="Gynecologist & PCOS Specialist",
        appointment_date=today + timedelta(days=9),
        appointment_time="11:00 AM",
        location="Lotus Women's Wellness Clinic",
        notes="Quarterly cycle review — bring Harmonia PDF report",
        status="upcoming",
        is_demo_data=True,
    ))

    # 9. Initial AI Companion Session
    ai_session = AIConversationSession(
        user_id=ananya.id,
        title="Welcome Check-in",
        language="en",
        is_demo_data=True,
    )
    db.add(ai_session)
    db.flush()
    db.add(AIConversationMessage(
        session_id=ai_session.id,
        user_id=ananya.id,
        role="assistant",
        content=(
            "Hello! I'm Harmonia, your personal wellness companion. You can talk to me about your health, "
            "your feelings, or simply how your day is going. I'm here to listen."
        ),
        language="en",
        is_demo_ai=True,
        model_label="Harmonia Welcome",
    ))

    # 10. Partner Connection (connected to Arjun demo partner, ALL permissions OFF by default!)
    p_conn = PartnerConnection(
        owner_user_id=ananya.id,
        partner_user_id=arjun.id,
        partner_name="Arjun Mehta",
        partner_email=PARTNER_DEMO_EMAIL,
        invitation_code="HARM-DEMO-2026",
        status="connected",
        is_demo_data=True,
    )
    db.add(p_conn)
    db.flush()
    db.add(PartnerSharingPermission(
        connection_id=p_conn.id,
        owner_user_id=ananya.id,
        share_estimated_period_dates=False,
        share_period_status=False,
        share_mood_updates=False,
        share_selected_symptoms=False,
        share_educational_resources=False,
    ))

    # 11. Notifications
    db.add_all([
        Notification(
            user_id=ananya.id,
            title="Afternoon Hydration Check",
            message="You're at 1,250 ml today. A warm glass of water can help ease afternoon fatigue.",
            category="wellness",
            action_route="/wellness",
            is_demo_data=True,
        ),
        Notification(
            user_id=ananya.id,
            title="Vitamin D3 Reminder",
            message="Scheduled for 01:30 PM with lunch.",
            category="medicine",
            action_route="/records",
            is_demo_data=True,
        ),
        Notification(
            user_id=ananya.id,
            title="Upcoming Clinic Visit",
            message=f"Dr. Kavita Rao appointment in 9 days ({(today + timedelta(days=9)).strftime('%b %d')}).",
            category="appointment",
            action_route="/records",
            is_demo_data=True,
        ),
    ])

    db.commit()
