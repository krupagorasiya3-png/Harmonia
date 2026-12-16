from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator


# --- Auth & Onboarding ---
class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)
    role: str = "user"

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, v: str, info):
        if "password" in info.data and v != info.data["password"]:
            raise ValueError("Passwords do not match.")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    remember_me: bool = True


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    reset_token: str
    new_password: str = Field(min_length=8, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class OnboardingRequest(BaseModel):
    # Step 2: Basic Profile (optional)
    age: Optional[int] = Field(default=None, ge=13, le=100)
    preferred_language: str = "en"
    dietary_preference: Optional[str] = "vegetarian"
    wellness_goals: List[str] = Field(default_factory=list)

    # Step 3: Menstrual Health (optional)
    last_period_start: Optional[date] = None
    last_period_end: Optional[date] = None
    avg_cycle_length: Optional[int] = Field(default=28, ge=18, le=60)
    typical_period_duration: Optional[int] = Field(default=5, ge=1, le=14)

    # Step 4: Health Information (optional)
    pcos_status: Optional[str] = "none"
    optional_symptoms: List[str] = Field(default_factory=list)
    allergies: List[str] = Field(default_factory=list)
    dietary_restrictions: List[str] = Field(default_factory=list)

    # Step 5: Personalization
    notifications_enabled: bool = True
    period_reminders: bool = True
    medicine_reminders_enabled: bool = True
    wellness_nudges: bool = True
    privacy_analytics_consent: bool = True
    ai_context_consent: bool = True


class UserProfileOut(BaseModel):
    age: Optional[int] = None
    preferred_language: str
    dietary_preference: Optional[str] = None
    wellness_goals: List[str] = []
    avg_cycle_length: Optional[int] = None
    typical_period_duration: Optional[int] = None
    pcos_status: Optional[str] = None
    optional_symptoms: List[str] = []
    allergies: List[str] = []
    dietary_restrictions: List[str] = []
    daily_water_target_ml: int
    daily_sleep_target_hours: float
    notifications_enabled: bool
    period_reminders: bool
    medicine_reminders_enabled: bool
    wellness_nudges: bool
    privacy_analytics_consent: bool
    ai_context_consent: bool

    class Config:
        from_attributes = True


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    is_demo: bool
    onboarding_completed: bool
    profile: Optional[UserProfileOut] = None

    class Config:
        from_attributes = True


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Menstrual Cycle ---
class PeriodStartRequest(BaseModel):
    start_date: date
    flow_intensity: Optional[str] = "moderate"
    notes: Optional[str] = None


class PeriodEndRequest(BaseModel):
    end_date: date
    cycle_id: Optional[int] = None
    notes: Optional[str] = None


class PeriodDayUpsertRequest(BaseModel):
    record_date: date
    flow_level: str = "medium"  # spotting, light, medium, heavy, none (to remove)
    pain_level: int = Field(default=0, ge=0, le=5)
    notes: Optional[str] = None


class CycleOut(BaseModel):
    id: int
    start_date: date
    end_date: Optional[date] = None
    cycle_length: Optional[int] = None
    period_duration: Optional[int] = None
    flow_intensity: Optional[str] = None
    notes: Optional[str] = None
    is_confirmed: bool
    is_demo_data: bool

    class Config:
        from_attributes = True


# --- Mood & Journal ---
class MoodCreateRequest(BaseModel):
    mood: str
    intensity: int = Field(default=3, ge=1, le=5)
    tags: List[str] = Field(default_factory=list)
    recorded_date: Optional[date] = None
    journal_title: Optional[str] = None
    journal_content: Optional[str] = None


class JournalCreateRequest(BaseModel):
    title: Optional[str] = None
    content: str = Field(min_length=1, max_length=5000)
    tags: List[str] = Field(default_factory=list)
    entry_date: Optional[date] = None
    mood_record_id: Optional[int] = None


# --- Wellness (Water, Sleep, Activity, Energy) ---
class WaterLogRequest(BaseModel):
    amount_ml: int = Field(gt=0, le=5000)
    tracked_date: Optional[date] = None


class WaterTargetRequest(BaseModel):
    daily_water_target_ml: int = Field(ge=500, le=6000)


class SleepLogRequest(BaseModel):
    duration_hours: float = Field(gt=0, le=24)
    quality: str = "good"
    quality_score: int = Field(default=4, ge=1, le=5)
    tracked_date: Optional[date] = None
    notes: Optional[str] = None


class ActivityLogRequest(BaseModel):
    activity_type: str
    duration_minutes: int = Field(gt=0, le=600)
    intensity: str = "moderate"
    tracked_date: Optional[date] = None
    notes: Optional[str] = None


class EnergyLogRequest(BaseModel):
    energy_level: int = Field(ge=1, le=5)
    tracked_date: Optional[date] = None
    notes: Optional[str] = None


# --- Nutrition ---
class NutritionGenerateRequest(BaseModel):
    dietary_preference: Optional[str] = None
    allergies: Optional[List[str]] = None


class MealReplaceRequest(BaseModel):
    replacement_name: Optional[str] = None


# --- Health Records ---
class SymptomCreateRequest(BaseModel):
    symptom_name: str = Field(min_length=1, max_length=100)
    severity: int = Field(default=2, ge=1, le=5)
    recorded_date: Optional[date] = None
    notes: Optional[str] = None


class MedicineCreateRequest(BaseModel):
    medicine_name: str = Field(min_length=1, max_length=140)
    dosage: str = Field(min_length=1, max_length=80)
    schedule_time: str = Field(min_length=1, max_length=40)
    frequency: str = "Daily"
    reminder_enabled: bool = True
    notes: Optional[str] = None


class AppointmentCreateRequest(BaseModel):
    doctor_name: str = Field(min_length=1, max_length=140)
    specialty: Optional[str] = "Gynecologist"
    appointment_date: date
    appointment_time: str = Field(min_length=1, max_length=30)
    location: Optional[str] = None
    notes: Optional[str] = None


class HealthReportCreateRequest(BaseModel):
    title: Optional[str] = None
    date_range_start: Optional[date] = None
    date_range_end: Optional[date] = None


# --- AI Companion ---
class AISessionCreateRequest(BaseModel):
    title: Optional[str] = "Conversation with Harmonia"
    language: str = "en"
    context_topic: Optional[str] = None


class AIMessageSendRequest(BaseModel):
    session_id: Optional[int] = None
    content: str = Field(min_length=1, max_length=4000)
    language: str = "en"
    context_topic: Optional[str] = None


class AIPreferencesUpdateRequest(BaseModel):
    preferred_language: Optional[str] = None
    tone: Optional[str] = None
    use_cycle_context: Optional[bool] = None
    use_mood_context: Optional[bool] = None
    use_nutrition_context: Optional[bool] = None


# --- Partner Connect ---
class PartnerConnectCodeRequest(BaseModel):
    invitation_code: str = Field(min_length=4, max_length=24)
    partner_name: Optional[str] = None
    partner_email: Optional[str] = None


class PartnerPermissionsUpdateRequest(BaseModel):
    share_estimated_period_dates: Optional[bool] = None
    share_period_status: Optional[bool] = None
    share_mood_updates: Optional[bool] = None
    share_selected_symptoms: Optional[bool] = None
    share_educational_resources: Optional[bool] = None


# --- Settings ---
class SettingsUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    age: Optional[int] = Field(default=None, ge=13, le=100)
    preferred_language: Optional[str] = None
    dietary_preference: Optional[str] = None
    wellness_goals: Optional[List[str]] = None
    avg_cycle_length: Optional[int] = Field(default=None, ge=18, le=60)
    typical_period_duration: Optional[int] = Field(default=None, ge=1, le=14)
    pcos_status: Optional[str] = None
    allergies: Optional[List[str]] = None
    dietary_restrictions: Optional[List[str]] = None
    daily_water_target_ml: Optional[int] = Field(default=None, ge=500, le=6000)
    daily_sleep_target_hours: Optional[float] = Field(default=None, ge=4.0, le=14.0)
    notifications_enabled: Optional[bool] = None
    period_reminders: Optional[bool] = None
    medicine_reminders_enabled: Optional[bool] = None
    wellness_nudges: Optional[bool] = None
    privacy_analytics_consent: Optional[bool] = None
    ai_context_consent: Optional[bool] = None
