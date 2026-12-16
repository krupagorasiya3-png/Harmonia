import React, { useEffect, useState } from "react";
import { Info, LineChart as LineChartIcon, Sparkles } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest } from "../lib/api";
import { cn, formatDisplayDate } from "../lib/utils";
import type { InsightItem } from "../types";
import { Badge, Card, EmptyState } from "../components/ui/Primitives";

interface InsightsPayload {
  cycle_trends: Array<{ label: string; cycle_length: number | null; period_duration: number | null }>;
  symptom_frequency: Array<{ symptom: string; count: number }>;
  mood_patterns: Array<{ mood: string; count: number }>;
  sleep_energy_trends: Array<{ date: string; label: string; sleep_hours: number | null; energy_level: number | null }>;
  hydration_trends: Array<{ label: string; amount_ml: number; target_ml: number }>;
  heatmap: Array<{
    date: string;
    day_label: string;
    month_label: string;
    intensity: number;
    mood: string | null;
    symptoms_count: number;
  }>;
  insights: InsightItem[];
  monthly_report: {
    period_label: string;
    cycles_logged: number;
    avg_cycle_length: number | null;
    mood_checkins: number;
    symptoms_logged: number;
    avg_sleep_hours: number | null;
    avg_energy_level: number | null;
    correlation_disclaimer: string;
  };
}

export const HealthInsightsPage: React.FC = () => {
  const [data, setData] = useState<InsightsPayload | null>(null);

  useEffect(() => {
    apiRequest<InsightsPayload>("/api/insights").then(setData);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-[#26232B]">Health Insights & Analytics</h1>
        <p className="text-sm text-[#5E5768] mt-1">
          Visual trends compiled strictly from your recorded health data.
        </p>
      </div>

      {/* Personalized Monthly Report Card */}
      {data?.monthly_report && (
        <Card className="p-6 bg-gradient-to-br from-[#F3EFFD]/60 via-white to-[#FAF0F3]/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#8065C7]">
                Monthly Summary Report
              </span>
              <h2 className="font-serif text-2xl text-[#26232B] mt-0.5">{data.monthly_report.period_label}</h2>
            </div>
            <Badge tone="lavender">Statistical Summary</Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "Cycles Logged", val: data.monthly_report.cycles_logged },
              { label: "Avg Cycle Length", val: data.monthly_report.avg_cycle_length ? `${data.monthly_report.avg_cycle_length} d` : "—" },
              { label: "Mood Check-ins", val: data.monthly_report.mood_checkins },
              { label: "Symptoms Logged", val: data.monthly_report.symptoms_logged },
              { label: "Avg Sleep", val: data.monthly_report.avg_sleep_hours ? `${data.monthly_report.avg_sleep_hours} hrs` : "—" },
              { label: "Avg Energy", val: data.monthly_report.avg_energy_level ? `${data.monthly_report.avg_energy_level}/5` : "—" },
            ].map((stat) => (
              <div key={stat.label} className="p-3.5 rounded-2xl bg-white border border-[#EBE6F2]">
                <span className="text-[11px] text-[#8B8396]">{stat.label}</span>
                <p className="text-lg font-semibold text-[#26232B] mt-0.5">{stat.val}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 p-3 rounded-xl bg-white/80 border border-[#EBE6F2] flex items-start gap-2 text-xs text-[#5E5768]">
            <Info className="w-4 h-4 text-[#8065C7] shrink-0 mt-0.5" />
            {data.monthly_report.correlation_disclaimer}
          </div>
        </Card>
      )}

      {/* 28-Day Calendar Heatmap + Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">28-Day Consistency Heatmap</h3>
          <p className="text-xs text-[#5E5768] mb-4">Daily check-in consistency across mood, hydration, and sleep</p>
          <div className="grid grid-cols-7 gap-2">
            {(data?.heatmap || []).map((cell) => {
              const bg =
                cell.intensity === 3
                  ? "bg-[#8065C7] text-white"
                  : cell.intensity === 2
                  ? "bg-[#A78BFA]/70 text-white"
                  : cell.intensity === 1
                  ? "bg-[#F3EFFD] text-[#5B41A3]"
                  : "bg-[#F5F1EC] text-[#8B8396]";
              return (
                <div
                  key={cell.date}
                  title={`${formatDisplayDate(cell.date)} • ${cell.intensity}/3 pillars${cell.mood ? ` • Mood: ${cell.mood}` : ""}`}
                  className={cn("h-11 rounded-xl flex flex-col items-center justify-center text-xs font-medium", bg)}
                >
                  <span>{cell.day_label}</span>
                  <span className="text-[9px] opacity-80">{cell.month_label}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-[#8065C7]" />
            <h3 className="font-serif text-xl text-[#26232B]">Data-Backed Observations</h3>
          </div>
          {data?.insights && data.insights.length > 0 ? (
            <div className="space-y-3">
              {data.insights.map((ins) => (
                <div key={ins.id} className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
                  <h4 className="text-xs font-semibold text-[#26232B]">{ins.title}</h4>
                  <p className="text-xs text-[#5E5768] mt-1 leading-relaxed">{ins.message}</p>
                  <p className="text-[11px] text-[#8B8396] mt-1.5">{ins.confidence_note}</p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<LineChartIcon className="w-5 h-5" />}
              title="More logs needed for observations"
              description="Continue recording your cycle, sleep, energy, or mood entries to generate tailored observations."
            />
          )}
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Cycle & Period Duration Trends</h3>
          <p className="text-xs text-[#5E5768] mb-4">Cycle length and period days across logged cycles</p>
          {data?.cycle_trends && data.cycle_trends.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.cycle_trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="cycle_length" name="Cycle Length (d)" stroke="#8065C7" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="period_duration" name="Period Days" stroke="#D9A6B5" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={<LineChartIcon className="w-5 h-5" />} title="No cycle trends yet" description="Record cycles to view duration trends." />
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Symptom Frequency</h3>
          <p className="text-xs text-[#5E5768] mb-4">Most commonly logged symptoms</p>
          {data?.symptom_frequency && data.symptom_frequency.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.symptom_frequency} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <YAxis dataKey="symptom" type="category" width={130} tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Occurrences" fill="#D9A6B5" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={<LineChartIcon className="w-5 h-5" />} title="No symptoms logged" description="Log symptoms in Health Records to track frequency." />
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Sleep & Energy Patterns</h3>
          <p className="text-xs text-[#5E5768] mb-4">Sleep hours alongside daily self-rated energy (1–5)</p>
          {data?.sleep_energy_trends && data.sleep_energy_trends.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.sleep_energy_trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="sleep_hours" name="Sleep (hrs)" stroke="#8065C7" strokeWidth={2} connectNulls />
                  <Line type="monotone" dataKey="energy_level" name="Energy (1-5)" stroke="#A8B9A2" strokeWidth={2} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={<LineChartIcon className="w-5 h-5" />} title="No sleep or energy logs" description="Log sleep and energy in Wellness Tracker." />
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Hydration Consistency</h3>
          <p className="text-xs text-[#5E5768] mb-4">Daily water intake compared over recent days</p>
          {data?.hydration_trends && data.hydration_trends.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.hydration_trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <Tooltip />
                  <Bar dataKey="amount_ml" name="Water (ml)" fill="#A78BFA" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={<LineChartIcon className="w-5 h-5" />} title="No hydration logs" description="Log water intake in Wellness Tracker." />
          )}
        </Card>
      </div>
    </div>
  );
};
