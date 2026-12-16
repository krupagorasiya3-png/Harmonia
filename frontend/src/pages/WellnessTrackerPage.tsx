import React, { useEffect, useState } from "react";
import { Activity, BatteryCharging, Droplets, Moon, Plus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiRequest } from "../lib/api";
import { formatDisplayDate } from "../lib/utils";
import { Badge, Button, Card, Input, Select } from "../components/ui/Primitives";

interface WellnessPayload {
  hydration: {
    today_ml: number;
    target_ml: number;
    percent: number;
    weekly: Array<{ date: string; day: string; amount_ml: number; target_ml: number }>;
  };
  sleep: Array<{ id: number; tracked_date: string; duration_hours: number; quality: string; quality_score: number }>;
  activities: Array<{ id: number; tracked_date: string; activity_type: string; duration_minutes: number; intensity: string }>;
  energy: Array<{ id: number; tracked_date: string; energy_level: number; notes?: string | null }>;
}

export const WellnessTrackerPage: React.FC = () => {
  const [data, setData] = useState<WellnessPayload | null>(null);
  const [customWater, setCustomWater] = useState("300");
  const [targetWater, setTargetWater] = useState("2250");

  const [sleepHours, setSleepHours] = useState("7.5");
  const [sleepQuality, setSleepQuality] = useState("good");

  const [actType, setActType] = useState("walking");
  const [actMins, setActMins] = useState("30");
  const [actIntensity, setActIntensity] = useState("moderate");

  const [energyLevel, setEnergyLevel] = useState(4);
  const [energyNote, setEnergyNote] = useState("");

  const loadWellness = async () => {
    const res = await apiRequest<WellnessPayload>("/api/wellness");
    setData(res);
    setTargetWater(String(res.hydration.target_ml));
  };

  useEffect(() => {
    loadWellness();
  }, []);

  const addWater = async (ml: number) => {
    await apiRequest("/api/wellness/water", {
      method: "POST",
      body: JSON.stringify({ amount_ml: ml }),
    });
    loadWellness();
  };

  const updateTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/wellness/water/target", {
      method: "PUT",
      body: JSON.stringify({ daily_water_target_ml: Number(targetWater) || 2250 }),
    });
    loadWellness();
  };

  const handleLogSleep = async (e: React.FormEvent) => {
    e.preventDefault();
    const scoreMap: Record<string, number> = { poor: 2, fair: 3, good: 4, restful: 5 };
    await apiRequest("/api/wellness/sleep", {
      method: "POST",
      body: JSON.stringify({
        duration_hours: Number(sleepHours),
        quality: sleepQuality,
        quality_score: scoreMap[sleepQuality] || 4,
      }),
    });
    loadWellness();
  };

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/wellness/activity", {
      method: "POST",
      body: JSON.stringify({
        activity_type: actType,
        duration_minutes: Number(actMins),
        intensity: actIntensity,
      }),
    });
    loadWellness();
  };

  const handleLogEnergy = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/wellness/energy", {
      method: "POST",
      body: JSON.stringify({ energy_level: energyLevel, notes: energyNote || undefined }),
    });
    setEnergyNote("");
    loadWellness();
  };

  const pct = data?.hydration.percent ?? 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-[#26232B]">Daily Wellness Tracker</h1>
        <p className="text-sm text-[#5E5768] mt-1">
          Track hydration, sleep, gentle movement, and daily energy levels. Every entry updates your Overview dashboard.
        </p>
      </div>

      {/* Hydration Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8065C7]">
            <Droplets className="w-4 h-4" /> Hydration Ring
          </div>

          <div className="relative w-36 h-36 my-4 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
              <circle cx="64" cy="64" r={radius} stroke="#F3EFFD" strokeWidth="10" fill="none" />
              <circle
                cx="64"
                cy="64"
                r={radius}
                stroke="#8065C7"
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-serif text-2xl text-[#26232B]">{pct}%</span>
              <span className="text-[11px] text-[#5E5768]">{data?.hydration.today_ml ?? 0} ml</span>
            </div>
          </div>

          <div className="w-full space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {[200, 250, 500].map((amt) => (
                <Button key={amt} size="sm" variant="soft" onClick={() => addWater(amt)}>
                  <Plus className="w-3 h-3" /> {amt}ml
                </Button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input type="number" min={50} max={2000} value={customWater} onChange={(e) => setCustomWater(e.target.value)} />
              <Button size="sm" onClick={() => addWater(Number(customWater) || 250)}>Add</Button>
            </div>
            <form onSubmit={updateTarget} className="flex items-center gap-2 pt-2 border-t border-[#F2EEF8]">
              <span className="text-[11px] text-[#5E5768] shrink-0">Goal (ml):</span>
              <Input type="number" min={500} max={6000} value={targetWater} onChange={(e) => setTargetWater(e.target.value)} className="py-1.5 text-xs" />
              <Button type="submit" size="sm" variant="secondary">Set</Button>
            </form>
          </div>
        </Card>

        <Card className="lg:col-span-2 p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Weekly Hydration Chart</h3>
          <p className="text-xs text-[#5E5768] mb-4">Daily water intake (ml) over the past 7 days</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.hydration.weekly || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0ECF6" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#5E5768" }} />
                <YAxis tick={{ fontSize: 12, fill: "#5E5768" }} />
                <Tooltip />
                <Bar dataKey="amount_ml" name="Water (ml)" fill="#A78BFA" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Sleep, Activity, Energy */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sleep */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8065C7]">
            <Moon className="w-4 h-4" /> Sleep Tracking
          </div>
          <form onSubmit={handleLogSleep} className="space-y-3">
            <div>
              <label className="block text-xs text-[#5E5768] mb-1">Hours Slept</label>
              <Input type="number" step="0.5" min="1" max="16" value={sleepHours} onChange={(e) => setSleepHours(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-[#5E5768] mb-1">Sleep Quality</label>
              <Select value={sleepQuality} onChange={(e) => setSleepQuality(e.target.value)}>
                <option value="restful">Restful</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="poor">Poor</option>
              </Select>
            </div>
            <Button type="submit" size="sm" className="w-full">Log Sleep</Button>
          </form>
          <div className="pt-3 border-t border-[#F2EEF8] space-y-2 max-h-44 overflow-y-auto">
            {(data?.sleep || []).slice(0, 5).map((s) => (
              <div key={s.id} className="flex items-center justify-between text-xs">
                <span className="text-[#5E5768]">{formatDisplayDate(s.tracked_date)}</span>
                <span className="font-medium text-[#26232B]">{s.duration_hours} hrs</span>
                <Badge tone="lavender" className="capitalize">{s.quality}</Badge>
              </div>
            ))}
          </div>
        </Card>

        {/* Activity */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5B7A52]">
            <Activity className="w-4 h-4" /> Physical Activity
          </div>
          <form onSubmit={handleLogActivity} className="space-y-3">
            <div>
              <label className="block text-xs text-[#5E5768] mb-1">Activity Type</label>
              <Select value={actType} onChange={(e) => setActType(e.target.value)}>
                <option value="walking">Walking</option>
                <option value="yoga">Yoga</option>
                <option value="exercise">Exercise / Strength</option>
                <option value="stretching">Stretching</option>
                <option value="other">Other Movement</option>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-[#5E5768] mb-1">Minutes</label>
                <Input type="number" min={5} max={300} value={actMins} onChange={(e) => setActMins(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs text-[#5E5768] mb-1">Intensity</label>
                <Select value={actIntensity} onChange={(e) => setActIntensity(e.target.value)}>
                  <option value="gentle">Gentle</option>
                  <option value="moderate">Moderate</option>
                  <option value="vigorous">Vigorous</option>
                </Select>
              </div>
            </div>
            <Button type="submit" size="sm" className="w-full">Log Activity</Button>
          </form>
          <div className="pt-3 border-t border-[#F2EEF8] space-y-2 max-h-44 overflow-y-auto">
            {(data?.activities || []).slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center justify-between text-xs">
                <span className="text-[#5E5768]">{formatDisplayDate(a.tracked_date)}</span>
                <span className="font-medium text-[#26232B] capitalize">{a.activity_type}</span>
                <Badge tone="sage">{a.duration_minutes} min</Badge>
              </div>
            ))}
          </div>
        </Card>

        {/* Energy */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9C4A63]">
            <BatteryCharging className="w-4 h-4" /> Daily Energy Level
          </div>
          <form onSubmit={handleLogEnergy} className="space-y-3">
            <div>
              <div className="flex justify-between text-xs text-[#5E5768] mb-1">
                <span>Energy Rating</span>
                <strong className="text-[#8065C7]">{energyLevel} / 5</strong>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                value={energyLevel}
                onChange={(e) => setEnergyLevel(Number(e.target.value))}
                className="w-full accent-[#8065C7]"
              />
            </div>
            <Input
              value={energyNote}
              onChange={(e) => setEnergyNote(e.target.value)}
              placeholder="Optional note (e.g. afternoon dip)"
            />
            <Button type="submit" size="sm" className="w-full">Save Energy Level</Button>
          </form>
          <div className="pt-3 border-t border-[#F2EEF8] space-y-2 max-h-44 overflow-y-auto">
            {(data?.energy || []).slice(0, 5).map((en) => (
              <div key={en.id} className="flex items-center justify-between text-xs">
                <span className="text-[#5E5768]">{formatDisplayDate(en.tracked_date)}</span>
                <Badge tone={en.energy_level <= 2 ? "rose" : "lavender"}>
                  Level {en.energy_level}/5
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
