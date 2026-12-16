from datetime import datetime, date, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    Index,
)
from sqlalchemy.orm import relationship
from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


# 1. Users
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(30), default="user", nullable=False)  # "user" | "partner"
    is_active = Column(Boolean, default=True, nullable=False)
    is_demo = Column(Boolean, default=False, nullable=False)
    onboarding_completed = Column(Boolean, default=False, nullable=False)
    reset_token = Column(String(128), nullable=True)
    reset_token_expires = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    ai_preferences = relationship("AIConversationPreference", back_populates="user", uselist=False, cascade="all, delete-orphan")


# 2. UserProfiles
class UserProfile(Base):
    __tablename__ = "user_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    age = Column(Integer, nullable=True)
    preferred_language = Column(String(20), default="en", nullable=False)  # en, hi, hinglish, gu, gujlish
    dietary_preference = Column(String(40), default="vegetarian", nullable=True)  # vegetarian, non_vegetarian, vegan
    wellness_goals = Column(JSON, default=list, nullable=False)
    avg_cycle_length = Column(Integer, default=28, nullable=True)
    typical_period_duration = Column(Integer, default=5, nullable=True)
    pcos_status = Column(String(50), default="none", nullable=True)  # none, self_reported, diagnosed, unsure
    optional_symptoms = Column(JSON, default=list, nullable=False)
    allergies = Column(JSON, default=list, nullable=False)
    dietary_restrictions = Column(JSON, default=list, nullable=False)
    daily_water_target_ml = Column(Integer, default=2250, nullable=False)
    daily_sleep_target_hours = Column(Float, default=8.0, nullable=False)
    notifications_enabled = Column(Boolean, default=True, nullable=False)
    period_reminders = Column(Boolean, default=True, nullable=False)
    medicine_reminders_enabled = Column(Boolean, default=True, nullable=False)
    wellness_nudges = Column(Boolean, default=True, nullable=False)
    privacy_analytics_consent = Column(Boolean, default=True, nullable=False)
    ai_context_consent = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="profile")


# 3. MenstrualCycles
class MenstrualCycle(Base):
    __tablename__ = "menstrual_cycles"
    __table_args__ = (Index("ix_cycles_user_start", "user_id", "start_date"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=True)
    cycle_length = Column(Integer, nullable=True)  # days until next cycle start
    period_duration = Column(Integer, nullable=True)  # days of bleeding
    flow_intensity = Column(String(30), default="moderate", nullable=True)  # light, moderate, heavy
    notes = Column(Text, nullable=True)
    is_confirmed = Column(Boolean, default=True, nullable=False)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


# 4. PeriodRecords (daily granular bleeding/flow records for calendar interactions)
class PeriodRecord(Base):
    __tablename__ = "period_records"
    __table_args__ = (Index("ix_period_records_user_date", "user_id", "record_date"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    cycle_id = Column(Integer, ForeignKey("menstrual_cycles.id", ondelete="SET NULL"), nullable=True)
    record_date = Column(Date, nullable=False)
    flow_level = Column(String(20), default="medium", nullable=False)  # spotting, light, medium, heavy
    pain_level = Column(Integer, default=0, nullable=False)  # 0-5
    notes = Column(Text, nullable=True)
    is_confirmed = Column(Boolean, default=True, nullable=False)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


# 5. MoodRecords
class MoodRecord(Base):
    __tablename__ = "mood_records"
    __table_args__ = (Index("ix_mood_user_date", "user_id", "recorded_at"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    mood = Column(String(40), nullable=False)  # happy, calm, sad, irritated, stressed, anxious, tired, overwhelmed
    intensity = Column(Integer, default=3, nullable=False)  # 1-5
    tags = Column(JSON, default=list, nullable=False)
    recorded_date = Column(Date, default=date.today, nullable=False, index=True)
    recorded_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    is_demo_data = Column(Boolean, default=False, nullable=False)


# 6. JournalEntries
class JournalEntry(Base):
    __tablename__ = "journal_entries"
    __table_args__ = (Index("ix_journal_user_date", "user_id", "entry_date"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    mood_record_id = Column(Integer, ForeignKey("mood_records.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(160), nullable=True)
    content = Column(Text, nullable=False)
    tags = Column(JSON, default=list, nullable=False)
    sentiment_label = Column(String(30), nullable=True)  # positive, reflective, mixed, heavy (non-clinical)
    sentiment_score = Column(Float, nullable=True)  # -1.0 to 1.0
    entry_date = Column(Date, default=date.today, nullable=False)
    is_private = Column(Boolean, default=True, nullable=False)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


# 7. SymptomRecords
class SymptomRecord(Base):
    __tablename__ = "symptom_records"
    __table_args__ = (Index("ix_symptom_user_date", "user_id", "recorded_date"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    symptom_name = Column(String(100), nullable=False)
    severity = Column(Integer, default=2, nullable=False)  # 1-5
    recorded_date = Column(Date, default=date.today, nullable=False)
    notes = Column(Text, nullable=True)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


# 8. WaterTracking
class WaterTracking(Base):
    __tablename__ = "water_tracking"
    __table_args__ = (Index("ix_water_user_date", "user_id", "tracked_date"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    tracked_date = Column(Date, default=date.today, nullable=False)
    amount_ml = Column(Integer, nullable=False)
    daily_target_ml = Column(Integer, default=2250, nullable=False)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


# 9. SleepTracking
class SleepTracking(Base):
    __tablename__ = "sleep_tracking"
    __table_args__ = (Index("ix_sleep_user_date", "user_id", "tracked_date"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    tracked_date = Column(Date, default=date.today, nullable=False)
    duration_hours = Column(Float, nullable=False)
    quality = Column(String(30), default="good", nullable=False)  # poor, fair, good, restful
    quality_score = Column(Integer, default=4, nullable=False)  # 1-5
    notes = Column(Text, nullable=True)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


# 10. ActivityRecords
class ActivityRecord(Base):
    __tablename__ = "activity_records"
    __table_args__ = (Index("ix_activity_user_date", "user_id", "tracked_date"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    tracked_date = Column(Date, default=date.today, nullable=False)
    activity_type = Column(String(50), nullable=False)  # walking, exercise, yoga, stretching, other
    duration_minutes = Column(Integer, nullable=False)
    intensity = Column(String(20), default="moderate", nullable=False)  # gentle, moderate, vigorous
    notes = Column(Text, nullable=True)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


# Daily Energy Records (complements Wellness Tracker)
class EnergyRecord(Base):
    __tablename__ = "energy_records"
    __table_args__ = (Index("ix_energy_user_date", "user_id", "tracked_date"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    tracked_date = Column(Date, default=date.today, nullable=False)
    energy_level = Column(Integer, nullable=False)  # 1-5
    notes = Column(Text, nullable=True)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


# 11. NutritionPlans
class NutritionPlan(Base):
    __tablename__ = "nutrition_plans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    dietary_type = Column(String(40), default="vegetarian", nullable=False)
    week_start_date = Column(Date, default=date.today, nullable=False)
    grocery_items = Column(JSON, default=list, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    meals = relationship("MealRecord", back_populates="plan", cascade="all, delete-orphan")


# 12. MealRecords
class MealRecord(Base):
    __tablename__ = "meal_records"
    __table_args__ = (Index("ix_meals_user_date", "user_id", "meal_date"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    plan_id = Column(Integer, ForeignKey("nutrition_plans.id", ondelete="CASCADE"), nullable=True)
    meal_date = Column(Date, default=date.today, nullable=False)
    day_of_week = Column(String(20), nullable=False)  # Monday..Sunday
    meal_slot = Column(String(30), nullable=False)  # breakfast, lunch, snack, dinner
    meal_name = Column(String(160), nullable=False)
    description = Column(Text, nullable=True)
    ingredients = Column(JSON, default=list, nullable=False)
    protein_grams = Column(Float, default=0.0, nullable=False)
    fibre_grams = Column(Float, default=0.0, nullable=False)
    prep_time_minutes = Column(Integer, default=20, nullable=False)
    tags = Column(JSON, default=list, nullable=False)
    is_completed = Column(Boolean, default=False, nullable=False)
    is_favorite = Column(Boolean, default=False, nullable=False)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    plan = relationship("NutritionPlan", back_populates="meals")


# 13. MedicineReminders
class MedicineReminder(Base):
    __tablename__ = "medicine_reminders"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    medicine_name = Column(String(140), nullable=False)
    dosage = Column(String(80), nullable=False)
    schedule_time = Column(String(40), nullable=False)  # e.g. "08:30 AM"
    frequency = Column(String(50), default="Daily", nullable=False)
    reminder_enabled = Column(Boolean, default=True, nullable=False)
    taken_today = Column(Boolean, default=False, nullable=False)
    last_taken_at = Column(DateTime(timezone=True), nullable=True)
    notes = Column(Text, nullable=True)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


# 14. DoctorAppointments
class DoctorAppointment(Base):
    __tablename__ = "doctor_appointments"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_name = Column(String(140), nullable=False)
    specialty = Column(String(100), default="Gynecologist", nullable=True)
    appointment_date = Column(Date, nullable=False)
    appointment_time = Column(String(30), nullable=False)
    location = Column(String(200), nullable=True)
    notes = Column(Text, nullable=True)
    status = Column(String(30), default="upcoming", nullable=False)  # upcoming, completed, cancelled
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


# 15. AIConversationPreferences
class AIConversationPreference(Base):
    __tablename__ = "ai_conversation_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    preferred_language = Column(String(20), default="en", nullable=False)  # en, hi, hinglish, gu, gujlish
    tone = Column(String(30), default="warm_empathetic", nullable=False)
    use_cycle_context = Column(Boolean, default=True, nullable=False)
    use_mood_context = Column(Boolean, default=True, nullable=False)
    use_nutrition_context = Column(Boolean, default=True, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="ai_preferences")


# 16. AIConversationSessions
class AIConversationSession(Base):
    __tablename__ = "ai_conversation_sessions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), default="Conversation with Harmonia", nullable=False)
    language = Column(String(20), default="en", nullable=False)
    context_topic = Column(String(60), nullable=True)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    messages = relationship("AIConversationMessage", back_populates="session", cascade="all, delete-orphan")


# 17. AIConversationMessages
class AIConversationMessage(Base):
    __tablename__ = "ai_conversation_messages"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("ai_conversation_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # "user" | "assistant"
    content = Column(Text, nullable=False)
    language = Column(String(20), default="en", nullable=False)
    is_demo_ai = Column(Boolean, default=True, nullable=False)
    model_label = Column(String(120), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    session = relationship("AIConversationSession", back_populates="messages")


# 18. PartnerConnections
class PartnerConnection(Base):
    __tablename__ = "partner_connections"

    id = Column(Integer, primary_key=True, index=True)
    owner_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    partner_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    partner_name = Column(String(120), nullable=True)
    partner_email = Column(String(255), nullable=True)
    invitation_code = Column(String(24), unique=True, nullable=False, index=True)
    status = Column(String(30), default="pending", nullable=False)  # pending, connected, rejected, revoked
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    permissions = relationship("PartnerSharingPermission", back_populates="connection", uselist=False, cascade="all, delete-orphan")


# 19. PartnerSharingPermissions (ALL disabled by default!)
class PartnerSharingPermission(Base):
    __tablename__ = "partner_sharing_permissions"

    id = Column(Integer, primary_key=True, index=True)
    connection_id = Column(Integer, ForeignKey("partner_connections.id", ondelete="CASCADE"), unique=True, nullable=False)
    owner_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    share_estimated_period_dates = Column(Boolean, default=False, nullable=False)
    share_period_status = Column(Boolean, default=False, nullable=False)
    share_mood_updates = Column(Boolean, default=False, nullable=False)
    share_selected_symptoms = Column(Boolean, default=False, nullable=False)
    share_educational_resources = Column(Boolean, default=False, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    connection = relationship("PartnerConnection", back_populates="permissions")


# 20. HealthReports
class HealthReport(Base):
    __tablename__ = "health_reports"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    date_range_start = Column(Date, nullable=False)
    date_range_end = Column(Date, nullable=False)
    summary_snapshot = Column(JSON, default=dict, nullable=False)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


# 21. Notifications
class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (Index("ix_notif_user_read", "user_id", "is_read"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)
    category = Column(String(40), default="wellness", nullable=False)  # cycle, medicine, wellness, partner, appointment
    is_read = Column(Boolean, default=False, nullable=False)
    action_route = Column(String(100), nullable=True)
    is_demo_data = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
