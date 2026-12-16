import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Shield, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import { LANGUAGES } from "../lib/utils";
import type { User } from "../types";
import { HarmoniaLogo } from "../components/layout/HarmoniaLogo";
import { Button, Card, Input, Select, Switch } from "../components/ui/Primitives";

const WELLNESS_GOALS = [
  "Track cycle patterns",
  "Manage PCOD/PCOS gently",
  "Improve emotional balance",
  "Better sleep & energy",
  "Balanced nutrition",
];

const COMMON_SYMPTOMS = [
  "Mild cramps",
  "Irregular cycles",
  "Fatigue",
  "Bloating",
  "Mood sensitivity",
  "Acne / skin changes",
];

export const OnboardingPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  // Step 2: Basic Profile
  const [age, setAge] = useState<string>("");
  const [preferredLanguage, setPreferredLanguage] = useState("en");
  const [dietaryPreference, setDietaryPreference] = useState("vegetarian");
  const [wellnessGoals, setWellnessGoals] = useState<string[]>(["Track cycle patterns"]);

  // Step 3: Menstrual Health (optional)
  const [lastPeriodStart, setLastPeriodStart] = useState("");
  const [lastPeriodEnd, setLastPeriodEnd] = useState("");
  const [avgCycleLength, setAvgCycleLength] = useState("28");
  const [typicalPeriodDuration, setTypicalPeriodDuration] = useState("5");

  // Step 4: Health Info (optional)
  const [pcosStatus, setPcosStatus] = useState("none");
  const [optionalSymptoms, setOptionalSymptoms] = useState<string[]>([]);
  const [allergiesText, setAllergiesText] = useState("");
  const [restrictionsText, setRestrictionsText] = useState("");

  // Step 5: Personalization
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [periodReminders, setPeriodReminders] = useState(true);
  const [wellnessNudges, setWellnessNudges] = useState(true);
  const [privacyAnalyticsConsent, setPrivacyAnalyticsConsent] = useState(true);
  const [aiContextConsent, setAiContextConsent] = useState(true);

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleFinish = async (skipSensitive = false) => {
    setSaving(true);
    try {
      await apiRequest<User>("/api/auth/onboarding", {
        method: "POST",
        body: JSON.stringify({
          age: age ? Number(age) : null,
          preferred_language: preferredLanguage,
          dietary_preference: dietaryPreference,
          wellness_goals: wellnessGoals,
          last_period_start: !skipSensitive && lastPeriodStart ? lastPeriodStart : null,
          last_period_end: !skipSensitive && lastPeriodEnd ? lastPeriodEnd : null,
          avg_cycle_length: avgCycleLength ? Number(avgCycleLength) : 28,
          typical_period_duration: typicalPeriodDuration ? Number(typicalPeriodDuration) : 5,
          pcos_status: skipSensitive ? "none" : pcosStatus,
          optional_symptoms: skipSensitive ? [] : optionalSymptoms,
          allergies: allergiesText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          dietary_restrictions: restrictionsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          notifications_enabled: notificationsEnabled,
          period_reminders: periodReminders,
          medicine_reminders_enabled: true,
          wellness_nudges: wellnessNudges,
          privacy_analytics_consent: privacyAnalyticsConsent,
          ai_context_consent: aiContextConsent,
        }),
      });
      await refreshUser();
      navigate("/dashboard");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-between mb-6">
          <HarmoniaLogo size="sm" />
          <span className="text-xs font-medium text-[#5E5768]">Step {step} of 5</span>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-[#EBE6F2] mb-6 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#A78BFA] to-[#8065C7] transition-all duration-300"
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>

        <Card className="p-6 sm:p-8 shadow-card">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                className="space-y-5"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#F3EFFD] text-[#8065C7] flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h1 className="font-serif text-3xl text-[#26232B]">
                  Welcome to Harmonia, {user?.full_name?.split(" ")[0] || "friend"}
                </h1>
                <p className="text-sm text-[#5E5768] leading-relaxed">
                  Let's take a gentle minute to shape Harmonia around your comfort. Every health question ahead is
                  completely optional—you are always in control of what you share.
                </p>
                <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] flex items-start gap-3">
                  <Shield className="w-5 h-5 text-[#8065C7] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#5E5768] leading-relaxed">
                    You can skip sensitive health questions and still use mood journaling, AI companion conversations,
                    nutrition planning, and daily wellness tracking right away.
                  </p>
                </div>
                <div className="flex items-center justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => handleFinish(true)}
                    className="text-xs font-medium text-[#5E5768] hover:text-[#26232B] underline"
                  >
                    Skip setup & enter dashboard
                  </button>
                  <Button onClick={() => setStep(2)}>
                    Begin Gently <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="font-serif text-2xl text-[#26232B]">Basic Profile</h2>
                  <p className="text-xs text-[#5E5768] mt-1">Help us personalize your language and meal ideas.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Age (Optional)</label>
                    <Input
                      type="number"
                      min={13}
                      max={100}
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="e.g. 26"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Preferred Language</label>
                    <Select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)}>
                      {LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Dietary Preference</label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { value: "vegetarian", label: "Vegetarian" },
                      { value: "non_vegetarian", label: "Non-Veg" },
                      { value: "vegan", label: "Vegan" },
                    ].map((opt) => (
                      <button
                        type="button"
                        key={opt.value}
                        onClick={() => setDietaryPreference(opt.value)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-medium transition ${
                          dietaryPreference === opt.value
                            ? "bg-[#F3EFFD] border-[#8065C7] text-[#664BB3]"
                            : "bg-[#FAF9F6] border-[#E4DDF0] text-[#5E5768]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5E5768] mb-2">Wellness Goals (Optional)</label>
                  <div className="flex flex-wrap gap-2">
                    {WELLNESS_GOALS.map((g) => {
                      const active = wellnessGoals.includes(g);
                      return (
                        <button
                          type="button"
                          key={g}
                          onClick={() => toggleItem(wellnessGoals, setWellnessGoals, g)}
                          className={`px-3 py-1.5 rounded-full border text-xs transition ${
                            active
                              ? "bg-[#8065C7] text-white border-[#8065C7]"
                              : "bg-white border-[#E4DDF0] text-[#5E5768] hover:border-[#A78BFA]"
                          }`}
                        >
                          {g}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4">
                  <Button variant="ghost" onClick={() => setStep(1)}>
                    <ArrowLeft className="w-4 h-4" /> Back
                  </Button>
                  <Button onClick={() => setStep(3)}>
                    Continue <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="font-serif text-2xl text-[#26232B]">Menstrual Health (Optional)</h2>
                  <p className="text-xs text-[#5E5768] mt-1">
                    Leave blank if you prefer not to share now—you can log cycle details anytime later.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Last Period Start Date</label>
                    <Input type="date" value={lastPeriodStart} onChange={(e) => setLastPeriodStart(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Last Period End Date</label>
                    <Input type="date" value={lastPeriodEnd} onChange={(e) => setLastPeriodEnd(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Average Cycle Length (days)</label>
                    <Input
                      type="number"
                      min={18}
                      max={60}
                      value={avgCycleLength}
                      onChange={(e) => setAvgCycleLength(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Typical Period Duration (days)</label>
                    <Input
                      type="number"
                      min={1}
                      max={14}
                      value={typicalPeriodDuration}
                      onChange={(e) => setTypicalPeriodDuration(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4">
                  <Button variant="ghost" onClick={() => setStep(2)}>
                    <ArrowLeft className="w-4 h-4" /> Back
                  </Button>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setStep(4)}>
                      Skip Step
                    </Button>
                    <Button onClick={() => setStep(4)}>
                      Continue <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="font-serif text-2xl text-[#26232B]">Health Context (Optional)</h2>
                  <p className="text-xs text-[#5E5768] mt-1">
                    Shared only to tailor educational insights and meal options safely.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5E5768] mb-1.5">PCOD / PCOS Status</label>
                  <Select value={pcosStatus} onChange={(e) => setPcosStatus(e.target.value)}>
                    <option value="none">Prefer not to say / None</option>
                    <option value="diagnosed">Clinically diagnosed by a doctor</option>
                    <option value="self_reported">Suspected / self-reported symptoms</option>
                    <option value="unsure">Unsure / exploring</option>
                  </Select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5E5768] mb-2">Common Symptoms (Optional)</label>
                  <div className="flex flex-wrap gap-2">
                    {COMMON_SYMPTOMS.map((sym) => {
                      const active = optionalSymptoms.includes(sym);
                      return (
                        <button
                          type="button"
                          key={sym}
                          onClick={() => toggleItem(optionalSymptoms, setOptionalSymptoms, sym)}
                          className={`px-3 py-1.5 rounded-full border text-xs transition ${
                            active
                              ? "bg-[#D9A6B5] text-white border-[#D9A6B5]"
                              : "bg-white border-[#E4DDF0] text-[#5E5768]"
                          }`}
                        >
                          {sym}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#5E5768] mb-1.5">
                      Food Allergies (comma-separated)
                    </label>
                    <Input
                      value={allergiesText}
                      onChange={(e) => setAllergiesText(e.target.value)}
                      placeholder="e.g. Peanuts, Dairy"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Dietary Restrictions</label>
                    <Input
                      value={restrictionsText}
                      onChange={(e) => setRestrictionsText(e.target.value)}
                      placeholder="e.g. Gluten-light, Low-spice"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4">
                  <Button variant="ghost" onClick={() => setStep(3)}>
                    <ArrowLeft className="w-4 h-4" /> Back
                  </Button>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setStep(5)}>
                      Skip Step
                    </Button>
                    <Button onClick={() => setStep(5)}>
                      Continue <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 5 && (
              <motion.div
                key="step5"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="font-serif text-2xl text-[#26232B]">Personalization & Privacy</h2>
                  <p className="text-xs text-[#5E5768] mt-1">You can update these preferences anytime in Settings.</p>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
                    <div>
                      <p className="text-sm font-medium text-[#26232B]">Gentle Reminders & Notifications</p>
                      <p className="text-xs text-[#5E5768]">Receive hydration, medicine, and cycle window nudges.</p>
                    </div>
                    <Switch checked={notificationsEnabled} onChange={setNotificationsEnabled} />
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
                    <div>
                      <p className="text-sm font-medium text-[#26232B]">Estimated Period Window Reminders</p>
                      <p className="text-xs text-[#5E5768]">Soft notice ahead of your estimated period window.</p>
                    </div>
                    <Switch checked={periodReminders} onChange={setPeriodReminders} />
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
                    <div>
                      <p className="text-sm font-medium text-[#26232B]">AI Companion Context Consent</p>
                      <p className="text-xs text-[#5E5768]">Allow Harmonia AI to gently reference your mood & cycle phase.</p>
                    </div>
                    <Switch checked={aiContextConsent} onChange={setAiContextConsent} />
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
                    <div>
                      <p className="text-sm font-medium text-[#26232B]">Wellness Pattern Insights</p>
                      <p className="text-xs text-[#5E5768]">Analyze your own logs to surface gentle correlations.</p>
                    </div>
                    <Switch checked={privacyAnalyticsConsent} onChange={setPrivacyAnalyticsConsent} />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4">
                  <Button variant="ghost" onClick={() => setStep(4)}>
                    <ArrowLeft className="w-4 h-4" /> Back
                  </Button>
                  <Button onClick={() => handleFinish(false)} disabled={saving}>
                    {saving ? "Saving..." : "Enter Harmonia"} <Check className="w-4 h-4" />
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      </div>
    </div>
  );
};
