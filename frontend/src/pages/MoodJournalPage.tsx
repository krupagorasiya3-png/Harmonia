import React, { useEffect, useState } from "react";
import {
  BatteryLow,
  BookHeart,
  CloudRain,
  Flame,
  HeartHandshake,
  Lock,
  Smile,
  Sparkles,
  Sun,
  Trash2,
  Wind,
  Zap,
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
import { apiRequest } from "../lib/api";
import { cn, formatDisplayDate } from "../lib/utils";
import { Badge, Button, Card, EmptyState, Input, Textarea } from "../components/ui/Primitives";

const MOOD_OPTIONS = [
  { key: "happy", label: "Happy", icon: Sun, color: "text-[#78966C] bg-[#EEF3EC]" },
  { key: "calm", label: "Calm", icon: Wind, color: "text-[#6A4FB6] bg-[#F3EFFD]" },
  { key: "sad", label: "Sad", icon: CloudRain, color: "text-[#5D738E] bg-[#EEF2F7]" },
  { key: "irritated", label: "Irritated", icon: Flame, color: "text-[#9E3F5A] bg-[#FAF0F3]" },
  { key: "stressed", label: "Stressed", icon: Zap, color: "text-[#9C6B28] bg-[#FDF6E9]" },
  { key: "anxious", label: "Anxious", icon: HeartHandshake, color: "text-[#7A4B8E] bg-[#F6EFFB]" },
  { key: "tired", label: "Tired", icon: BatteryLow, color: "text-[#5E5768] bg-[#F5F1EC]" },
  { key: "overwhelmed", label: "Overwhelmed", icon: Smile, color: "text-[#8E435A] bg-[#F5DCE7]/60" },
];

const QUICK_TAGS = ["Work", "Sleep", "Pre-period", "Rest", "Family", "Self-care", "Movement"];

interface MoodData {
  moods: Array<{ id: number; mood: string; intensity: number; tags: string[]; recorded_date: string; is_demo_data: boolean }>;
  journals: Array<{
    id: number;
    title: string;
    content: string;
    tags: string[];
    sentiment_label: string | null;
    entry_date: string;
    is_demo_data: boolean;
  }>;
  analytics: {
    weekly_distribution: Array<{ mood: string; count: number }>;
    monthly_trend: Array<{ date: string; label: string; mood: string; intensity: number; positivity_score: number }>;
    symptom_comparisons: Array<{ date: string; mood: string; symptoms: string[] }>;
    patterns: string[];
  };
}

export const MoodJournalPage: React.FC = () => {
  const [data, setData] = useState<MoodData | null>(null);
  const [selectedMood, setSelectedMood] = useState("calm");
  const [intensity, setIntensity] = useState(3);
  const [tags, setTags] = useState<string[]>([]);
  const [journalTitle, setJournalTitle] = useState("");
  const [journalContent, setJournalContent] = useState("");
  const [saving, setSaving] = useState(false);

  const loadMood = async () => {
    const res = await apiRequest<MoodData>("/api/mood");
    setData(res);
  };

  useEffect(() => {
    loadMood();
  }, []);

  const toggleTag = (t: string) => {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest("/api/mood", {
        method: "POST",
        body: JSON.stringify({
          mood: selectedMood,
          intensity,
          tags,
          journal_title: journalTitle || undefined,
          journal_content: journalContent || undefined,
        }),
      });
      setJournalTitle("");
      setJournalContent("");
      setTags([]);
      await loadMood();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteJournal = async (id: number) => {
    await apiRequest(`/api/mood/journal/${id}`, { method: "DELETE" });
    loadMood();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-[#26232B]">Mood Journal & Emotional Intelligence</h1>
        <p className="text-sm text-[#5E5768] mt-1">
          A private space for daily check-ins, reflections, and gentle emotional patterns.
        </p>
      </div>

      {/* Top Grid: Check-in Form + Patterns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-6">
          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <h2 className="font-serif text-xl text-[#26232B]">How are you feeling today?</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3">
                {MOOD_OPTIONS.map((m) => {
                  const Icon = m.icon;
                  const active = selectedMood === m.key;
                  return (
                    <button
                      type="button"
                      key={m.key}
                      onClick={() => setSelectedMood(m.key)}
                      className={cn(
                        "p-3 rounded-2xl border flex items-center gap-2.5 transition text-left",
                        active
                          ? "border-[#8065C7] bg-[#F3EFFD] shadow-xs"
                          : "border-[#EBE6F2] bg-[#FAF9F6] hover:border-[#C7B8EA]"
                      )}
                    >
                      <span className={cn("w-8 h-8 rounded-xl flex items-center justify-center shrink-0", m.color)}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-medium text-[#26232B]">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[#5E5768] mb-1.5">
                <span>Emotional Intensity</span>
                <span className="text-[#8065C7]">{intensity} / 5</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="w-full accent-[#8065C7]"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[#5E5768] mb-2">Optional Context Tags</span>
              <div className="flex flex-wrap gap-2">
                {QUICK_TAGS.map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => toggleTag(t)}
                    className={cn(
                      "px-3 py-1 rounded-full border text-xs transition",
                      tags.includes(t)
                        ? "bg-[#8065C7] text-white border-[#8065C7]"
                        : "bg-white border-[#E4DDF0] text-[#5E5768]"
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#F2EEF8]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5E5768]">Journal Reflection (Optional & Private)</span>
                <span className="text-[11px] text-[#8B8396] flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Encrypted at rest / Private to you
                </span>
              </div>
              <Input
                value={journalTitle}
                onChange={(e) => setJournalTitle(e.target.value)}
                placeholder="Give this moment a gentle title..."
              />
              <Textarea
                rows={3}
                value={journalContent}
                onChange={(e) => setJournalContent(e.target.value)}
                placeholder="Write freely about your day, thoughts, or energy..."
              />
            </div>

            <Button type="submit" disabled={saving}>
              <BookHeart className="w-4 h-4" /> {saving ? "Saving..." : "Save Daily Check-In"}
            </Button>
          </form>
        </Card>

        {/* Recurring Patterns & Symptom Overlap */}
        <Card className="p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8065C7] mb-3">
              <Sparkles className="w-4 h-4" /> Observed Patterns
            </div>
            {data?.analytics.patterns && data.analytics.patterns.length > 0 ? (
              <div className="space-y-3">
                {data.analytics.patterns.map((p, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] text-xs text-[#26232B] leading-relaxed">
                    {p}
                  </div>
                ))}
                <p className="text-[11px] text-[#8B8396]">
                  Reflective summary based solely on your entries—not a clinical assessment.
                </p>
              </div>
            ) : (
              <EmptyState
                icon={<Sparkles className="w-5 h-5" />}
                title="Patterns appear with more entries"
                description="Log at least 4 mood check-ins to surface gentle recurring emotional patterns."
              />
            )}
          </div>

          {data?.analytics.symptom_comparisons && data.analytics.symptom_comparisons.length > 0 && (
            <div className="pt-4 border-t border-[#F2EEF8]">
              <h4 className="text-xs font-semibold text-[#26232B] mb-2">Mood & Symptom Co-Logs</h4>
              <div className="space-y-2">
                {data.analytics.symptom_comparisons.slice(0, 3).map((item, i) => (
                  <div key={i} className="text-xs text-[#5E5768] flex items-center justify-between gap-2">
                    <span>{formatDisplayDate(item.date)}</span>
                    <span className="font-medium text-[#26232B]">{item.mood}</span>
                    <span className="truncate text-[#8B8396]">{item.symptoms.join(", ")}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Weekly Mood Distribution</h3>
          <p className="text-xs text-[#5E5768] mb-4">Check-in frequency across the past 7 days</p>
          {data?.analytics.weekly_distribution && data.analytics.weekly_distribution.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.analytics.weekly_distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis dataKey="mood" tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Entries" fill="#A78BFA" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={<BookHeart className="w-5 h-5" />}
              title="No moods logged this week"
              description="Submit a mood check-in above to populate your weekly mood distribution."
            />
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Monthly Emotional Trend</h3>
          <p className="text-xs text-[#5E5768] mb-4">30-day check-in ease & intensity history</p>
          {data?.analytics.monthly_trend && data.analytics.monthly_trend.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.analytics.monthly_trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <YAxis domain={[1, 5]} tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="positivity_score" name="Mood Ease (1-5)" stroke="#8065C7" fill="#A78BFA" fillOpacity={0.25} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={<BookHeart className="w-5 h-5" />}
              title="No monthly trend data yet"
              description="Your 30-day trend will appear as you save daily check-ins."
            />
          )}
        </Card>
      </div>

      {/* Journal Entries History */}
      <Card className="p-6">
        <h3 className="font-serif text-xl text-[#26232B] mb-4">Recent Journal Entries</h3>
        {data?.journals && data.journals.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.journals.map((j) => (
              <div key={j.id} className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] text-[#8B8396]">{formatDisplayDate(j.entry_date)}</span>
                      <h4 className="font-medium text-sm text-[#26232B] mt-0.5">{j.title || "Reflection"}</h4>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {j.sentiment_label && (
                        <Badge tone="neutral" title="Non-clinical reflective tone">
                          {j.sentiment_label}
                        </Badge>
                      )}
                      <button
                        onClick={() => handleDeleteJournal(j.id)}
                        aria-label="Delete entry"
                        className="p-1 text-[#8B8396] hover:text-[#9E3F5A] transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#5E5768] mt-2 leading-relaxed">{j.content}</p>
                </div>
                {j.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {j.tags.map((t) => (
                      <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#E4DDF0] text-[#5E5768]">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<BookHeart className="w-5 h-5" />}
            title="Your journal is waiting"
            description="Write a few thoughts in the check-in box above whenever you want a quiet space to reflect."
          />
        )}
      </Card>
    </div>
  );
};
