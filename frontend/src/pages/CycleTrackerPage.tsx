import React, { useEffect, useState } from "react";
import { CalendarHeart, ChevronLeft, ChevronRight, Info, Sparkles } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiRequest } from "../lib/api";
import { cn, formatDisplayDate } from "../lib/utils";
import type { CycleSummary } from "../types";
import { Badge, Button, Card, EmptyState, Input, Modal, Select, Textarea } from "../components/ui/Primitives";

interface CalendarDay {
  date: string;
  day: number;
  is_confirmed_period: boolean;
  flow_level: string | null;
  pain_level: number;
  notes: string | null;
  is_estimated_period: boolean;
  is_estimated_fertile: boolean;
  is_estimated_ovulation: boolean;
}

interface CycleRecord {
  id: number;
  start_date: string;
  end_date: string | null;
  cycle_length: number | null;
  period_duration: number | null;
  flow_intensity: string | null;
  notes: string | null;
  is_confirmed: boolean;
  is_demo_data: boolean;
}

export const CycleTrackerPage: React.FC = () => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const [days, setDays] = useState<CalendarDay[]>([]);
  const [summary, setSummary] = useState<CycleSummary | null>(null);
  const [history, setHistory] = useState<CycleRecord[]>([]);
  const [stats, setStats] = useState<{
    average_cycle_length: number | null;
    shortest_cycle: number | null;
    longest_cycle: number | null;
    average_period_duration: number | null;
  } | null>(null);

  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);
  const [dayFlow, setDayFlow] = useState("medium");
  const [dayPain, setDayPain] = useState(1);
  const [dayNotes, setDayNotes] = useState("");

  const [startModalOpen, setStartModalOpen] = useState(false);
  const [endModalOpen, setEndModalOpen] = useState(false);
  const [confirmDate, setConfirmDate] = useState(now.toISOString().slice(0, 10));
  const [confirmFlow, setConfirmFlow] = useState("moderate");

  const loadAll = async (y = year, m = month) => {
    const [calRes, cycRes] = await Promise.all([
      apiRequest<{ days: CalendarDay[]; summary: CycleSummary }>(`/api/cycles/calendar?year=${y}&month=${m}`),
      apiRequest<{ summary: CycleSummary; stats: any; history: CycleRecord[] }>("/api/cycles"),
    ]);
    setDays(calRes.days);
    setSummary(calRes.summary);
    setHistory(cycRes.history);
    setStats(cycRes.stats);
  };

  useEffect(() => {
    loadAll(year, month);
  }, [year, month]);

  const prevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleConfirmPeriodStart = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/cycles/period-start", {
      method: "POST",
      body: JSON.stringify({ start_date: confirmDate, flow_intensity: confirmFlow }),
    });
    setStartModalOpen(false);
    loadAll();
  };

  const handleConfirmPeriodEnd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/cycles/period-end", {
      method: "POST",
      body: JSON.stringify({
        end_date: confirmDate,
        cycle_id: summary?.active_cycle_id,
      }),
    });
    setEndModalOpen(false);
    loadAll();
  };

  const handleSaveDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDay) return;
    await apiRequest("/api/cycles/day", {
      method: "POST",
      body: JSON.stringify({
        record_date: selectedDay.date,
        flow_level: dayFlow,
        pain_level: dayPain,
        notes: dayNotes || undefined,
      }),
    });
    setSelectedDay(null);
    loadAll();
  };

  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const chartData = [...history]
    .reverse()
    .filter((c) => c.cycle_length !== null)
    .map((c) => ({
      label: formatDisplayDate(c.start_date),
      cycle_length: c.cycle_length,
      period_duration: c.period_duration,
    }));

  return (
    <div className="space-y-6">
      {/* Header + Primary Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-[#26232B]">Menstrual Cycle Tracker</h1>
          <p className="text-sm text-[#5E5768] mt-1">
            Confirmed dates stay distinct from statistical estimates. Click any calendar date to log or edit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button onClick={() => setStartModalOpen(true)}>
            <CalendarHeart className="w-4 h-4" /> My Period Has Started
          </Button>
          <Button variant="secondary" onClick={() => setEndModalOpen(true)}>
            My Period Has Ended
          </Button>
        </div>
      </div>

      {/* Main Grid: Calendar + Current Cycle Prediction Uncertainty */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-serif text-2xl text-[#26232B]">{monthLabel}</h2>
            <div className="flex items-center gap-1.5">
              <button
                onClick={prevMonth}
                className="p-2 rounded-xl border border-[#EBE6F2] hover:bg-[#F5F1EC] transition"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={nextMonth}
                className="p-2 rounded-xl border border-[#EBE6F2] hover:bg-[#F5F1EC] transition"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#8B8396] mb-2">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`empty-${i}`} className="h-12 sm:h-14" />
            ))}
            {days.map((d) => {
              const isToday = d.date === now.toISOString().slice(0, 10);
              return (
                <button
                  key={d.date}
                  onClick={() => {
                    setSelectedDay(d);
                    setDayFlow(d.flow_level || "medium");
                    setDayPain(d.pain_level || 1);
                    setDayNotes(d.notes || "");
                  }}
                  className={cn(
                    "h-12 sm:h-14 rounded-xl border flex flex-col items-center justify-center relative transition text-sm font-medium",
                    d.is_confirmed_period
                      ? "bg-[#D9A6B5] text-white border-[#C98FA0] shadow-xs"
                      : d.is_estimated_period
                      ? "bg-[#FAF0F3] text-[#8E435A] border-dashed border-[#D9A6B5]"
                      : d.is_estimated_ovulation
                      ? "bg-[#8065C7] text-white border-[#8065C7]"
                      : d.is_estimated_fertile
                      ? "bg-[#F3EFFD] text-[#664BB3] border-[#DED2FA]"
                      : "bg-[#FAF9F6] text-[#26232B] border-[#EFEBF6] hover:border-[#A78BFA]",
                    isToday && "ring-2 ring-[#8065C7] ring-offset-1"
                  )}
                >
                  <span>{d.day}</span>
                  {d.is_estimated_ovulation && (
                    <span className="text-[9px] leading-none opacity-90">Ov. est</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Calendar Legend */}
          <div className="flex flex-wrap items-center gap-4 mt-5 pt-4 border-t border-[#F2EEF8] text-xs text-[#5E5768]">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#D9A6B5] inline-block" /> Confirmed Period
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#FAF0F3] border border-dashed border-[#D9A6B5] inline-block" /> Estimated Period
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#F3EFFD] border border-[#DED2FA] inline-block" /> Fertile Window (Est.)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#8065C7] inline-block" /> Ovulation (Est.)
            </span>
          </div>
        </Card>

        {/* Right Info Card */}
        <div className="space-y-5">
          <Card className="p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8065C7]">
              <Sparkles className="w-4 h-4" /> Statistical Estimation
            </div>
            {summary?.has_cycle_data ? (
              <div className="mt-4 space-y-3">
                <div className="flex justify-between items-center py-2 border-b border-[#F2EEF8]">
                  <span className="text-xs text-[#5E5768]">Current Cycle Day</span>
                  <span className="text-sm font-semibold text-[#26232B]">Day {summary.current_cycle_day}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-[#F2EEF8]">
                  <span className="text-xs text-[#5E5768]">Current Phase</span>
                  <Badge tone="lavender">{summary.current_phase}</Badge>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-[#F2EEF8]">
                  <span className="text-xs text-[#5E5768]">Estimated Window</span>
                  <span className="text-xs font-semibold text-[#26232B]">
                    {formatDisplayDate(summary.estimated_window_start)} – {formatDisplayDate(summary.estimated_window_end)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-[#F2EEF8]">
                  <span className="text-xs text-[#5E5768]">Cycle Variability</span>
                  <span className="text-xs font-semibold text-[#26232B]">
                    ±{summary.cycle_variability_days ?? "—"} days
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] flex items-start gap-2.5 mt-3">
                  <Info className="w-4 h-4 text-[#8065C7] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#5E5768] leading-relaxed">{summary.uncertainty_note}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#5E5768] mt-3 leading-relaxed">
                Confirm your first period start date to generate statistical cycle estimates.
              </p>
            )}
          </Card>

          <Card className="p-6">
            <h3 className="font-serif text-lg text-[#26232B] mb-3">Cycle Statistics</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EBE6F2]">
                <span className="text-[11px] text-[#8B8396]">Avg Cycle</span>
                <p className="text-lg font-semibold text-[#26232B]">
                  {stats?.average_cycle_length ? `${stats.average_cycle_length} d` : "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EBE6F2]">
                <span className="text-[11px] text-[#8B8396]">Avg Period</span>
                <p className="text-lg font-semibold text-[#26232B]">
                  {stats?.average_period_duration ? `${stats.average_period_duration} d` : "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EBE6F2]">
                <span className="text-[11px] text-[#8B8396]">Shortest</span>
                <p className="text-lg font-semibold text-[#26232B]">
                  {stats?.shortest_cycle ? `${stats.shortest_cycle} d` : "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EBE6F2]">
                <span className="text-[11px] text-[#8B8396]">Longest</span>
                <p className="text-lg font-semibold text-[#26232B]">
                  {stats?.longest_cycle ? `${stats.longest_cycle} d` : "—"}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* History Chart + Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Cycle Length Trends</h3>
          <p className="text-xs text-[#5E5768] mb-4">Historical cycle lengths & period durations</p>
          {chartData.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#5E5768" }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="cycle_length" name="Cycle Length (days)" stroke="#8065C7" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="period_duration" name="Period Duration (days)" stroke="#D9A6B5" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={<CalendarHeart className="w-5 h-5" />}
              title="Need 2+ cycles for trend chart"
              description="Once you log at least two cycle start dates, your cycle length trend chart will appear here."
            />
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Cycle History</h3>
          <p className="text-xs text-[#5E5768] mb-4">Confirmed cycle start and end records</p>
          {history.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EBE6F2] text-[#8B8396]">
                    <th className="py-2 pr-3 font-medium">Start Date</th>
                    <th className="py-2 pr-3 font-medium">End Date</th>
                    <th className="py-2 pr-3 font-medium">Duration</th>
                    <th className="py-2 font-medium">Cycle Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F0FA]">
                  {history.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-medium text-[#26232B]">{formatDisplayDate(c.start_date)}</td>
                      <td className="py-2.5 pr-3 text-[#5E5768]">{c.end_date ? formatDisplayDate(c.end_date) : "Ongoing"}</td>
                      <td className="py-2.5 pr-3 text-[#5E5768]">{c.period_duration ? `${c.period_duration} days` : "—"}</td>
                      <td className="py-2.5 text-[#5E5768]">{c.cycle_length ? `${c.cycle_length} days` : "Current"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={<CalendarHeart className="w-5 h-5" />}
              title="No cycle history yet"
              description="Use 'My Period Has Started' or click a calendar date to record your cycle."
            />
          )}
        </Card>
      </div>

      {/* Period Start Dialog */}
      <Modal
        open={startModalOpen}
        onClose={() => setStartModalOpen(false)}
        title="My Period Has Started"
        subtitle="Confirm your actual period start date to recalculate predictions."
      >
        <form onSubmit={handleConfirmPeriodStart} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Start Date</label>
            <Input type="date" required value={confirmDate} onChange={(e) => setConfirmDate(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Flow Intensity</label>
            <Select value={confirmFlow} onChange={(e) => setConfirmFlow(e.target.value)}>
              <option value="light">Light</option>
              <option value="moderate">Moderate</option>
              <option value="heavy">Heavy</option>
            </Select>
          </div>
          <Button type="submit" className="w-full">Confirm Period Start</Button>
        </form>
      </Modal>

      {/* Period End Dialog */}
      <Modal
        open={endModalOpen}
        onClose={() => setEndModalOpen(false)}
        title="My Period Has Ended"
        subtitle="Record the actual ending date for your most recent cycle."
      >
        <form onSubmit={handleConfirmPeriodEnd} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">End Date</label>
            <Input type="date" required value={confirmDate} onChange={(e) => setConfirmDate(e.target.value)} />
          </div>
          <Button type="submit" className="w-full">Confirm Period End</Button>
        </form>
      </Modal>

      {/* Edit Individual Calendar Day */}
      <Modal
        open={!!selectedDay}
        onClose={() => setSelectedDay(null)}
        title={selectedDay ? `Record for ${formatDisplayDate(selectedDay.date)}` : "Edit Date"}
        subtitle="Record or remove a period day entry."
      >
        <form onSubmit={handleSaveDay} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Period Flow Status</label>
            <Select value={dayFlow} onChange={(e) => setDayFlow(e.target.value)}>
              <option value="spotting">Spotting</option>
              <option value="light">Light Flow</option>
              <option value="medium">Medium Flow</option>
              <option value="heavy">Heavy Flow</option>
              <option value="none">No Period / Remove Entry</option>
            </Select>
          </div>
          {dayFlow !== "none" && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#5E5768] mb-1.5">
                  Cramp / Pain Level ({dayPain}/5)
                </label>
                <input
                  type="range"
                  min={0}
                  max={5}
                  value={dayPain}
                  onChange={(e) => setDayPain(Number(e.target.value))}
                  className="w-full accent-[#8065C7]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Notes</label>
                <Textarea rows={2} value={dayNotes} onChange={(e) => setDayNotes(e.target.value)} placeholder="Optional notes..." />
              </div>
            </>
          )}
          <Button type="submit" className="w-full">Save Date Record</Button>
        </form>
      </Modal>
    </div>
  );
};
