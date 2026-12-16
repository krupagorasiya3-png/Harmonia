export interface UserProfile {
  age?: number | null;
  preferred_language: string;
  dietary_preference?: string | null;
  wellness_goals: string[];
  avg_cycle_length?: number | null;
  typical_period_duration?: number | null;
  pcos_status?: string | null;
  optional_symptoms: string[];
  allergies: string[];
  dietary_restrictions: string[];
  daily_water_target_ml: number;
  daily_sleep_target_hours: number;
  notifications_enabled: boolean;
  period_reminders: boolean;
  medicine_reminders_enabled: boolean;
  wellness_nudges: boolean;
  privacy_analytics_consent: boolean;
  ai_context_consent: boolean;
}

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: string;
  is_demo: boolean;
  onboarding_completed: boolean;
  profile?: UserProfile | null;
}

export interface CycleSummary {
  has_cycle_data: boolean;
  current_cycle_day: number | null;
  current_phase: string | null;
  phase_description: string;
  is_currently_on_period: boolean;
  active_cycle_id: number | null;
  last_period_start: string | null;
  last_period_end: string | null;
  estimated_cycle_length: number;
  estimated_period_duration: number;
  estimated_next_period_date: string | null;
  estimated_window_start: string | null;
  estimated_window_end: string | null;
  days_until_estimated_period: number | null;
  ovulation_estimated_date: string | null;
  fertile_window_start: string | null;
  fertile_window_end: string | null;
  cycle_variability_days: number | null;
  is_irregular: boolean;
  confidence_level: string;
  uncertainty_note: string;
  cycles_recorded_count: number;
  cycle_progress_percent: number;
}

export interface InsightItem {
  id: string;
  category: string;
  title: string;
  message: string;
  confidence_note: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  category: string;
  is_read: boolean;
  action_route?: string | null;
  created_at: string;
}
