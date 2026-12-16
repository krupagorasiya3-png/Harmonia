import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  BookOpen,
  CalendarHeart,
  CheckCircle2,
  Droplets,
  Flame,
  Heart,
  Info,
  MessageCircleHeart,
  Moon,
  Pill,
  Plus,
  Smile,
  Sparkles,
  Stethoscope,
  Sun,
  Utensils,
  Wind,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import { formatDisplayDate, getGreeting } from "../lib/utils";
import type { CycleSummary, InsightItem } from "../types";
import { Badge, Button, Card, EmptyState, Input, Modal, Select, SkeletonCard, Textarea } from "../components/ui/Primitives";

interface DashboardPayload {
  today_date: string;
  is_demo_account: boolean;
  cycle_overview: CycleSummary;
  today_wellness: {
    mood: string | null;
    mood_intensity: number | null;
    water_ml: number;
    water_target_ml: number;
    sleep_hours: number | null;
    sleep_quality: string | null;
    activity_minutes: number;
    activity_label: string | null;
    energy_level: number | null;
    progress_percent: number;
  };
  weekly_summary: Array<{
    date: string;
    day: string;
    water_ml: number;
    water_liters: number;
    sleep_hours: number;
    activity_minutes: number;
    mood_score: number | null;
  }>;
  personalized_insights: InsightItem[];
  unread_notifications: number;
  pending_medicines: number;
}

const NEED_OPTIONS = [
  { key: "listen", label: "Someone to listen", icon: MessageCircleHeart, prompt: "I just need someone to listen to how my day is going." },
  { key: "emotional_support", label: "Emotional support", icon: Heart, prompt: "I've been feeling emotionally overwhelmed and could use some support." },
  { key: "nutrition", label: "Nutrition guidance", icon: Utensils, prompt: "Give me some healthy meal ideas that feel nourishing today." },
  { key: "relaxation", label: "Relaxation", icon: Wind, prompt: "Help me relax and unwind today." },
  { key: "health_info", label: "Health information", icon: BookOpen, prompt: "Help me understand PCOS and cycle health gently." },
  { key: "motivation", label: "Motivation", icon: Sun, prompt: "I'm feeling a bit low on energy and could use gentle motivation." },
];

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeChartTab, setActiveChartTab] = useState<"hydration" | "sleep" | "activity" | "mood">("hydration");

  // Quick-action modals
  const [modalType, setModalType] = useState<
    null | "periodStart" | "periodEnd" | "mood" | "symptom" | "water" | "medicine" | "appointment"
  >(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string>("");

  // Form states
  const todayIso = new Date().toISOString().slice(0, 10);
  const [periodDate, setPeriodDate] = useState(todayIso);
  const [flowIntensity, setFlowIntensity] = useState("moderate");

  const [moodValue, setMoodValue] = useState("calm");
  const [moodIntensity, setMoodIntensity] = useState(3);
  const [moodNote, setMoodNote] = useState("");

  const [symptomName, setSymptomName] = useState("Lower Abdominal Cramps");
  const [symptomSeverity, setSymptomSeverity] = useState(2);
  const [symptomNotes, setSymptomNotes] = useState("");

  const [waterMl, setWaterMl] = useState("250");

  const [medName, setMedName] = useState("");
  const [medDosage, setMedDosage] = useState("");
  const [medTime, setMedTime] = useState("09:00 AM");

  const [docName, setDocName] = useState("");
  const [apptDate, setApptDate] = useState(todayIso);
  const [apptTime, setApptTime] = useState("10:30 AM");

  const loadDashboard = async () => {
    try {
      const res = await apiRequest<DashboardPayload>("/api/dashboard");
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const showFeedback = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => setFeedbackBanner(""), 3500);
  };

  const handlePeriodStart = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/cycles/period-start", {
      method: "POST",
      body: JSON.stringify({ start_date: periodDate, flow_intensity: flowIntensity }),
    });
    setModalType(null);
    showFeedback("Period start date confirmed and cycle estimates updated.");
    loadDashboard();
  };

  const handlePeriodEnd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/cycles/period-end", {
      method: "POST",
      body: JSON.stringify({
        end_date: periodDate,
        cycle_id: data?.cycle_overview.active_cycle_id,
      }),
    });
    setModalType(null);
    showFeedback("Period end date recorded and history updated.");
    loadDashboard();
  };

  const handleLogMood = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/mood", {
      method: "POST",
      body: JSON.stringify({
        mood: moodValue,
        intensity: moodIntensity,
        journal_content: moodNote || undefined,
      }),
    });
    setModalType(null);
    setMoodNote("");
    showFeedback("Mood check-in saved.");
    loadDashboard();
  };

  const handleLogSymptom = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/records/symptoms", {
      method: "POST",
      body: JSON.stringify({
        symptom_name: symptomName,
        severity: symptomSeverity,
        notes: symptomNotes || undefined,
      }),
    });
    setModalType(null);
    setSymptomNotes("");
    showFeedback("Symptom logged to Health Records.");
    loadDashboard();
  };

  const handleAddWater = async (amount: number) => {
    await apiRequest("/api/wellness/water", {
      method: "POST",
      body: JSON.stringify({ amount_ml: amount }),
    });
    setModalType(null);
    showFeedback(`Added ${amount} ml water.`);
    loadDashboard();
  };

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/records/medicines", {
      method: "POST",
      body: JSON.stringify({
        medicine_name: medName,
        dosage: medDosage,
        schedule_time: medTime,
      }),
    });
    setModalType(null);
    setMedName("");
    setMedDosage("");
    showFeedback("Medicine reminder added.");
    loadDashboard();
  };

  const handleBookAppt = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/records/appointments", {
      method: "POST",
      body: JSON.stringify({
        doctor_name: docName,
        appointment_date: apptDate,
        appointment_time: apptTime,
      }),
    });
    setModalType(null);
    setDocName("");
    showFeedback("Appointment added to Health Records.");
    loadDashboard();
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonCard />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <SkeletonCard className="lg:col-span-2 h-60" />
          <SkeletonCard className="h-60" />
        </div>
      </div>
    );
  }

  const firstName = user?.full_name?.split(" ")[0] || "Friend";
  const cyc = data?.cycle_overview;
  const well = data?.today_wellness;
  const formattedToday = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-xs font-medium uppercase tracking-wider text-[#8065C7]">{formattedToday}</span>
            {data?.is_demo_account && (
              <Badge tone="lavender">Demonstration Data</Badge>
            )}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#26232B] mt-1">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-[#5E5768] mt-1">Let's take a moment for yourself today.</p>
        </div>

        {feedbackBanner && (
          <div className="rounded-xl bg-[#EEF3EC] border border-[#CFE0CA] px-4 py-2 text-xs font-medium text-[#3F5938] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {feedbackBanner}
          </div>
        )}
      </div>

      {/* Top Row: A. Cycle Overview + C. AI Companion */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* A. Cycle Overview */}
        <Card className="lg:col-span-2 p-6 relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-gradient-to-br from-[#A78BFA]/12 to-[#F5DCE7]/30 pointer-events-none" />
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                <CalendarHeart className="w-4 h-4 text-[#8065C7]" />
                <span className="text-xs font-semibold uppercase tracking-wider text-[#8065C7]">
                  Cycle Overview
                </span>
              </div>
              {cyc?.has_cycle_data ? (
                <div className="mt-3 flex items-baseline gap-3 flex-wrap">
                  <h2 className="font-serif text-3xl text-[#26232B]">
                    Cycle Day {cyc.current_cycle_day}
                  </h2>
                  {cyc.current_phase && (
                    <Badge tone={cyc.is_currently_on_period ? "rose" : "lavender"}>
                      {cyc.current_phase}
                    </Badge>
                  )}
                </div>
              ) : (
                <h2 className="font-serif text-2xl text-[#26232B] mt-3">
                  No Cycle History Logged Yet
                </h2>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setModalType("periodStart")}>
                Period Started
              </Button>
              {cyc?.has_cycle_data && (
                <Button size="sm" variant="secondary" onClick={() => setModalType("periodEnd")}>
                  Period Ended
                </Button>
              )}
            </div>
          </div>

          {cyc?.has_cycle_data ? (
            <>
              <p className="text-sm text-[#5E5768] mt-3 leading-relaxed max-w-2xl">
                {cyc.phase_description}
              </p>

              {/* Progress Visualization */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs text-[#5E5768] mb-1.5">
                  <span>
                    Confirmed Last Start:{" "}
                    <strong className="text-[#26232B]">{formatDisplayDate(cyc.last_period_start)}</strong>
                  </span>
                  <span>
                    Estimated Next Window:{" "}
                    <strong className="text-[#8065C7]">
                      {formatDisplayDate(cyc.estimated_window_start)} – {formatDisplayDate(cyc.estimated_window_end)}
                    </strong>
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#F3EFFD] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#A78BFA] via-[#8065C7] to-[#D9A6B5] transition-all duration-500"
                    style={{ width: `${cyc.cycle_progress_percent}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-[#F2EEF8]">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-[#8B8396]">
                    Estimated Next Period
                  </span>
                  <p className="text-sm font-semibold text-[#26232B] mt-0.5">
                    {formatDisplayDate(cyc.estimated_next_period_date)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-[#8B8396]">
                    Days Until Estimate
                  </span>
                  <p className="text-sm font-semibold text-[#26232B] mt-0.5">
                    {cyc.days_until_estimated_period !== null
                      ? cyc.days_until_estimated_period >= 0
                        ? `~${cyc.days_until_estimated_period} days`
                        : `${Math.abs(cyc.days_until_estimated_period)} days past avg`
                      : "—"}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[11px] uppercase tracking-wider text-[#8B8396]">
                    Confidence Note
                  </span>
                  <p className="text-xs text-[#5E5768] mt-0.5 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 text-[#8065C7] shrink-0" />
                    {cyc.is_irregular ? "Irregular range (±4–7d)" : "Statistical estimate"}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="mt-5">
              <EmptyState
                icon={<CalendarHeart className="w-5 h-5" />}
                title="Start tracking at your own pace"
                description="Confirm your last period start date whenever you're ready to unlock cycle day tracking and statistical window estimates."
                action={
                  <Button size="sm" onClick={() => setModalType("periodStart")}>
                    Record Last Period Start
                  </Button>
                }
              />
            </div>
          )}
        </Card>

        {/* C. AI Companion Card */}
        <Card className="p-6 bg-gradient-to-br from-[#F3EFFD] via-white to-[#FAF0F3] border-[#E4DAFA] flex flex-col justify-between">
          <div>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#A78BFA] to-[#8065C7] text-white flex items-center justify-center shadow-sm mb-4">
              <Sparkles className="w-5 h-5" />
            </div>
            <h2 className="font-serif text-2xl text-[#26232B]">Your Harmonia Companion</h2>
            <p className="text-sm text-[#5E5768] mt-2 leading-relaxed">
              Here whenever you need someone to listen—in English, Hindi, Hinglish, Gujarati, or Gujlish.
            </p>
          </div>

          <div className="mt-6 space-y-2.5">
            <Button onClick={() => navigate("/companion")} className="w-full" size="lg">
              <MessageCircleHeart className="w-4 h-4" /> Talk to Harmonia
            </Button>
            <p className="text-[11px] text-center text-[#8B8396]">
              Supportive wellness companion • Non-diagnostic
            </p>
          </div>
        </Card>
      </div>

      {/* B. Today's Wellness + G. Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-serif text-xl text-[#26232B]">Today's Wellness</h3>
              <p className="text-xs text-[#5E5768]">Your daily rhythm across mood, hydration, rest, and movement</p>
            </div>
            <Badge tone="sage">{well?.progress_percent ?? 0}% Daily Progress</Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
              <div className="flex items-center gap-2 text-xs text-[#5E5768]">
                <Smile className="w-4 h-4 text-[#8065C7]" /> Today's Mood
              </div>
              <p className="text-lg font-semibold text-[#26232B] mt-2 capitalize">
                {well?.mood || "Not logged"}
              </p>
              <button
                onClick={() => setModalType("mood")}
                className="text-[11px] text-[#8065C7] font-medium mt-1 hover:underline"
              >
                {well?.mood ? "Update check-in" : "+ Log mood"}
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
              <div className="flex items-center gap-2 text-xs text-[#5E5768]">
                <Droplets className="w-4 h-4 text-[#8065C7]" /> Water Intake
              </div>
              <p className="text-lg font-semibold text-[#26232B] mt-2">
                {well?.water_ml ?? 0} <span className="text-xs font-normal text-[#5E5768]">/ {well?.water_target_ml ?? 2250} ml</span>
              </p>
              <button
                onClick={() => handleAddWater(250)}
                className="text-[11px] text-[#8065C7] font-medium mt-1 hover:underline"
              >
                +250 ml glass
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
              <div className="flex items-center gap-2 text-xs text-[#5E5768]">
                <Moon className="w-4 h-4 text-[#8065C7]" /> Sleep Duration
              </div>
              <p className="text-lg font-semibold text-[#26232B] mt-2">
                {well?.sleep_hours ? `${well.sleep_hours} hrs` : "Not logged"}
              </p>
              <button
                onClick={() => navigate("/wellness")}
                className="text-[11px] text-[#8065C7] font-medium mt-1 hover:underline"
              >
                {well?.sleep_quality ? `Quality: ${well.sleep_quality}` : "+ Log sleep"}
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
              <div className="flex items-center gap-2 text-xs text-[#5E5768]">
                <Activity className="w-4 h-4 text-[#A8B9A2]" /> Activity
              </div>
              <p className="text-lg font-semibold text-[#26232B] mt-2">
                {well?.activity_minutes ? `${well.activity_minutes} min` : "0 min"}
              </p>
              <button
                onClick={() => navigate("/wellness")}
                className="text-[11px] text-[#8065C7] font-medium mt-1 hover:underline capitalize"
              >
                {well?.activity_label ? well.activity_label : "+ Log movement"}
              </button>
            </div>
          </div>
        </Card>

        {/* G. Quick Actions */}
        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Quick Actions</h3>
          <p className="text-xs text-[#5E5768] mb-4">Fast, gentle updates in one tap</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" size="sm" onClick={() => setModalType("mood")} className="justify-start">
              <Smile className="w-3.5 h-3.5 text-[#8065C7]" /> Log Mood
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setModalType("symptom")} className="justify-start">
              <Flame className="w-3.5 h-3.5 text-[#D9A6B5]" /> Log Symptoms
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setModalType("water")} className="justify-start">
              <Droplets className="w-3.5 h-3.5 text-[#8065C7]" /> Add Water
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setModalType("periodStart")} className="justify-start">
              <CalendarHeart className="w-3.5 h-3.5 text-[#D9A6B5]" /> Update Period
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setModalType("medicine")} className="justify-start">
              <Pill className="w-3.5 h-3.5 text-[#A8B9A2]" /> Add Medicine
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setModalType("appointment")} className="justify-start">
              <Stethoscope className="w-3.5 h-3.5 text-[#8065C7]" /> Book Appt
            </Button>
          </div>
        </Card>
      </div>

      {/* D. Today, I Need... */}
      <Card className="p-6">
        <div className="mb-4">
          <h3 className="font-serif text-xl text-[#26232B]">Today, I Need...</h3>
          <p className="text-xs text-[#5E5768]">Select what feels right—Harmonia will open with that context ready</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {NEED_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.key}
                onClick={() =>
                  navigate("/companion", {
                    state: { prefillTopic: opt.key, prefillPrompt: opt.prompt },
                  })
                }
                className="group p-4 rounded-2xl border border-[#EBE6F2] bg-[#FAF9F6] hover:bg-[#F3EFFD] hover:border-[#C7B8EA] text-left transition-all duration-150"
              >
                <div className="w-9 h-9 rounded-xl bg-white border border-[#EBE6F2] text-[#8065C7] flex items-center justify-center mb-3 group-hover:scale-105 transition">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-medium text-[#26232B] block leading-snug">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* E. Personalized Insights + F. Weekly Wellness Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Personalized Insights */}
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-serif text-xl text-[#26232B]">Personalized Insights</h3>
            <Sparkles className="w-4 h-4 text-[#8065C7]" />
          </div>

          {data?.personalized_insights && data.personalized_insights.length > 0 ? (
            <div className="space-y-3">
              {data.personalized_insights.map((ins) => (
                <div key={ins.id} className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
                  <h4 className="text-xs font-semibold text-[#26232B]">{ins.title}</h4>
                  <p className="text-xs text-[#5E5768] mt-1 leading-relaxed">{ins.message}</p>
                  <p className="text-[11px] text-[#8B8396] mt-2">{ins.confidence_note}</p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Sparkles className="w-5 h-5" />}
              title="Insights grow with your check-ins"
              description="As you log your mood, sleep, energy, or cycles across a few days, Harmonia will highlight gentle patterns from your own history."
            />
          )}
        </Card>

        {/* Weekly Wellness Summary */}
        <Card className="lg:col-span-3 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-serif text-xl text-[#26232B]">Weekly Wellness Summary</h3>
              <p className="text-xs text-[#5E5768]">7-day overview of your recorded habits</p>
            </div>
            <div className="flex rounded-xl bg-[#F5F1EC] p-1">
              {(["hydration", "sleep", "activity", "mood"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveChartTab(tab)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium capitalize transition ${
                    activeChartTab === tab ? "bg-white text-[#26232B] shadow-xs" : "text-[#5E5768]"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {activeChartTab === "hydration" ? (
                <BarChart data={data?.weekly_summary || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#5E5768" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#5E5768" }} />
                  <Tooltip />
                  <Bar dataKey="water_ml" name="Water (ml)" fill="#A78BFA" radius={[8, 8, 0, 0]} />
                </BarChart>
              ) : activeChartTab === "sleep" ? (
                <AreaChart data={data?.weekly_summary || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#5E5768" }} />
                  <YAxis domain={[0, 12]} tick={{ fontSize: 12, fill: "#5E5768" }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="sleep_hours" name="Sleep (hrs)" stroke="#8065C7" fill="#A78BFA" fillOpacity={0.22} />
                </AreaChart>
              ) : activeChartTab === "activity" ? (
                <BarChart data={data?.weekly_summary || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#5E5768" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#5E5768" }} />
                  <Tooltip />
                  <Bar dataKey="activity_minutes" name="Activity (min)" fill="#A8B9A2" radius={[8, 8, 0, 0]} />
                </BarChart>
              ) : (
                <AreaChart data={data?.weekly_summary || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#5E5768" }} />
                  <YAxis domain={[1, 5]} tick={{ fontSize: 12, fill: "#5E5768" }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="mood_score" name="Mood Ease (1-5)" stroke="#D9A6B5" fill="#F5DCE7" fillOpacity={0.6} connectNulls />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Quick Action Modals */}
      <Modal
        open={modalType === "periodStart"}
        onClose={() => setModalType(null)}
        title="Confirm Period Start"
        subtitle="Record the actual date your period started."
      >
        <form onSubmit={handlePeriodStart} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Start Date</label>
            <Input type="date" required value={periodDate} onChange={(e) => setPeriodDate(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Initial Flow</label>
            <Select value={flowIntensity} onChange={(e) => setFlowIntensity(e.target.value)}>
              <option value="light">Light</option>
              <option value="moderate">Moderate</option>
              <option value="heavy">Heavy</option>
            </Select>
          </div>
          <Button type="submit" className="w-full">Save Period Start</Button>
        </form>
      </Modal>

      <Modal
        open={modalType === "periodEnd"}
        onClose={() => setModalType(null)}
        title="Confirm Period End"
        subtitle="Save the date your period ended to update cycle duration."
      >
        <form onSubmit={handlePeriodEnd} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">End Date</label>
            <Input type="date" required value={periodDate} onChange={(e) => setPeriodDate(e.target.value)} />
          </div>
          <Button type="submit" className="w-full">Save Period End</Button>
        </form>
      </Modal>

      <Modal open={modalType === "mood"} onClose={() => setModalType(null)} title="Quick Mood Check-In">
        <form onSubmit={handleLogMood} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">How are you feeling?</label>
            <Select value={moodValue} onChange={(e) => setMoodValue(e.target.value)}>
              {["happy", "calm", "sad", "irritated", "stressed", "anxious", "tired", "overwhelmed"].map((m) => (
                <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Intensity ({moodIntensity}/5)</label>
            <input
              type="range"
              min={1}
              max={5}
              value={moodIntensity}
              onChange={(e) => setMoodIntensity(Number(e.target.value))}
              className="w-full accent-[#8065C7]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Optional Note</label>
            <Textarea rows={3} value={moodNote} onChange={(e) => setMoodNote(e.target.value)} placeholder="Anything on your mind..." />
          </div>
          <Button type="submit" className="w-full">Save Mood</Button>
        </form>
      </Modal>

      <Modal open={modalType === "symptom"} onClose={() => setModalType(null)} title="Log Symptom">
        <form onSubmit={handleLogSymptom} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Symptom</label>
            <Input required value={symptomName} onChange={(e) => setSymptomName(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Severity ({symptomSeverity}/5)</label>
            <input
              type="range"
              min={1}
              max={5}
              value={symptomSeverity}
              onChange={(e) => setSymptomSeverity(Number(e.target.value))}
              className="w-full accent-[#8065C7]"
            />
          </div>
          <Textarea rows={2} value={symptomNotes} onChange={(e) => setSymptomNotes(e.target.value)} placeholder="Optional notes..." />
          <Button type="submit" className="w-full">Save Symptom</Button>
        </form>
      </Modal>

      <Modal open={modalType === "water"} onClose={() => setModalType(null)} title="Add Water Intake">
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {[200, 250, 500].map((amt) => (
              <Button key={amt} variant="soft" onClick={() => handleAddWater(amt)}>
                <Plus className="w-3.5 h-3.5" /> {amt} ml
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input type="number" min={50} max={2000} value={waterMl} onChange={(e) => setWaterMl(e.target.value)} />
            <Button onClick={() => handleAddWater(Number(waterMl) || 250)}>Add Custom</Button>
          </div>
        </div>
      </Modal>

      <Modal open={modalType === "medicine"} onClose={() => setModalType(null)} title="Add Medicine or Supplement">
        <form onSubmit={handleAddMedicine} className="space-y-3">
          <Input required value={medName} onChange={(e) => setMedName(e.target.value)} placeholder="Medicine / Supplement name" />
          <Input required value={medDosage} onChange={(e) => setMedDosage(e.target.value)} placeholder="Dosage (e.g. 500 mg)" />
          <Input required value={medTime} onChange={(e) => setMedTime(e.target.value)} placeholder="Schedule time (e.g. 09:00 AM)" />
          <Button type="submit" className="w-full">Save Medicine Reminder</Button>
        </form>
      </Modal>

      <Modal open={modalType === "appointment"} onClose={() => setModalType(null)} title="Book Doctor Appointment">
        <form onSubmit={handleBookAppt} className="space-y-3">
          <Input required value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="Doctor name (e.g. Dr. Kavita Rao)" />
          <Input type="date" required value={apptDate} onChange={(e) => setApptDate(e.target.value)} />
          <Input required value={apptTime} onChange={(e) => setApptTime(e.target.value)} placeholder="Time (e.g. 11:00 AM)" />
          <Button type="submit" className="w-full">Save Appointment</Button>
        </form>
      </Modal>
    </div>
  );
};
