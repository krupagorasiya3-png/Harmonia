import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Download, HeartHandshake, Lock, Shield, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import { LANGUAGES } from "../lib/utils";
import { Button, Card, Input, Modal, Select, Switch } from "../components/ui/Primitives";

export const SettingsPage: React.FC = () => {
  const { refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("en");
  const [dietaryPreference, setDietaryPreference] = useState("vegetarian");
  const [pcosStatus, setPcosStatus] = useState("none");
  const [waterTarget, setWaterTarget] = useState("2250");
  const [sleepTarget, setSleepTarget] = useState("8");

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [periodReminders, setPeriodReminders] = useState(true);
  const [medicineReminders, setMedicineReminders] = useState(true);
  const [wellnessNudges, setWellnessNudges] = useState(true);
  const [privacyConsent, setPrivacyConsent] = useState(true);
  const [aiContextConsent, setAiContextConsent] = useState(true);

  const [aiTone, setAiTone] = useState("warm_empathetic");
  const [useCycleCtx, setUseCycleCtx] = useState(true);
  const [useMoodCtx, setUseMoodCtx] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    apiRequest<any>("/api/settings").then((res) => {
      setFullName(res.user.full_name || "");
      setAge(res.profile.age ? String(res.profile.age) : "");
      setPreferredLanguage(res.profile.preferred_language || "en");
      setDietaryPreference(res.profile.dietary_preference || "vegetarian");
      setPcosStatus(res.profile.pcos_status || "none");
      setWaterTarget(String(res.profile.daily_water_target_ml || 2250));
      setSleepTarget(String(res.profile.daily_sleep_target_hours || 8));
      setNotificationsEnabled(res.profile.notifications_enabled);
      setPeriodReminders(res.profile.period_reminders);
      setMedicineReminders(res.profile.medicine_reminders_enabled);
      setWellnessNudges(res.profile.wellness_nudges);
      setPrivacyConsent(res.profile.privacy_analytics_consent);
      setAiContextConsent(res.profile.ai_context_consent);

      setAiTone(res.ai_preferences.tone || "warm_empathetic");
      setUseCycleCtx(res.ai_preferences.use_cycle_context);
      setUseMoodCtx(res.ai_preferences.use_mood_context);
    });
  }, []);

  const flashMsg = (msg: string) => {
    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(""), 3000);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await Promise.all([
      apiRequest("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          full_name: fullName,
          age: age ? Number(age) : null,
          preferred_language: preferredLanguage,
          dietary_preference: dietaryPreference,
          pcos_status: pcosStatus,
          daily_water_target_ml: Number(waterTarget) || 2250,
          daily_sleep_target_hours: Number(sleepTarget) || 8,
          notifications_enabled: notificationsEnabled,
          period_reminders: periodReminders,
          medicine_reminders_enabled: medicineReminders,
          wellness_nudges: wellnessNudges,
          privacy_analytics_consent: privacyConsent,
          ai_context_consent: aiContextConsent,
        }),
      }),
      apiRequest("/api/ai/preferences", {
        method: "PUT",
        body: JSON.stringify({
          preferred_language: preferredLanguage,
          tone: aiTone,
          use_cycle_context: useCycleCtx,
          use_mood_context: useMoodCtx,
        }),
      }),
    ]);
    await refreshUser();
    flashMsg("All profile, AI, and privacy preferences saved.");
  };

  const handleExportJson = async () => {
    const data = await apiRequest("/api/settings/export");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "harmonia_personal_data_export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      flashMsg("Password updated successfully.");
    } catch (err: any) {
      flashMsg(err.message || "Could not change password.");
    }
  };

  const handleDeleteAccount = async () => {
    await apiRequest("/api/auth/account", { method: "DELETE" });
    logout();
    navigate("/auth");
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl text-[#26232B]">Settings & Privacy</h1>
          <p className="text-sm text-[#5E5768] mt-1">
            Manage your profile, language, AI context, notifications, and personal data.
          </p>
        </div>
        {savedMsg && (
          <div className="rounded-xl bg-[#EEF3EC] border border-[#CFE0CA] px-3.5 py-2 text-xs text-[#3F5938] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> {savedMsg}
          </div>
        )}
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Personal Profile */}
        <Card className="p-6 space-y-4">
          <h2 className="font-serif text-xl text-[#26232B]">Personal Profile & Language</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5E5768] mb-1">Full Name</label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E5768] mb-1">Age</label>
              <Input type="number" min={13} max={100} value={age} onChange={(e) => setAge(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E5768] mb-1">Preferred Language</label>
              <Select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E5768] mb-1">Dietary Preference</label>
              <Select value={dietaryPreference} onChange={(e) => setDietaryPreference(e.target.value)}>
                <option value="vegetarian">Vegetarian</option>
                <option value="non_vegetarian">Non-Vegetarian</option>
                <option value="vegan">Vegan</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E5768] mb-1">PCOD / PCOS Status</label>
              <Select value={pcosStatus} onChange={(e) => setPcosStatus(e.target.value)}>
                <option value="none">None / Prefer not to say</option>
                <option value="diagnosed">Clinically diagnosed</option>
                <option value="self_reported">Self-reported symptoms</option>
                <option value="unsure">Unsure</option>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#5E5768] mb-1">Water Goal (ml)</label>
                <Input type="number" min={500} max={6000} value={waterTarget} onChange={(e) => setWaterTarget(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E5768] mb-1">Sleep Goal (hrs)</label>
                <Input type="number" step="0.5" min={4} max={14} value={sleepTarget} onChange={(e) => setSleepTarget(e.target.value)} />
              </div>
            </div>
          </div>
        </Card>

        {/* Notifications & AI Preferences */}
        <Card className="p-6 space-y-4">
          <h2 className="font-serif text-xl text-[#26232B]">Notifications, Privacy & AI Personalization</h2>
          <div className="space-y-3">
            {[
              { label: "Enable Notifications", desc: "Receive reminders for hydration, meds, and upcoming dates", val: notificationsEnabled, set: setNotificationsEnabled },
              { label: "Period Window Reminders", desc: "Gentle heads-up ahead of estimated period windows", val: periodReminders, set: setPeriodReminders },
              { label: "Medicine Reminders", desc: "Daily prompts for scheduled supplements or medicines", val: medicineReminders, set: setMedicineReminders },
              { label: "Wellness Pattern Analytics", desc: "Allow Harmonia to generate insights from your own logs", val: privacyConsent, set: setPrivacyConsent },
              { label: "AI Companion Context Consent", desc: "Allow Harmonia AI to gently personalize responses using your profile", val: aiContextConsent, set: setAiContextConsent },
              { label: "Share Cycle Context with AI", desc: "Include current cycle phase in AI Companion context", val: useCycleCtx, set: setUseCycleCtx },
              { label: "Share Mood Context with AI", desc: "Include recent mood check-in in AI Companion context", val: useMoodCtx, set: setUseMoodCtx },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
                <div>
                  <p className="text-sm font-medium text-[#26232B]">{row.label}</p>
                  <p className="text-xs text-[#5E5768]">{row.desc}</p>
                </div>
                <Switch checked={row.val} onChange={row.set} label={row.label} />
              </div>
            ))}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="secondary" size="sm" onClick={() => navigate("/partner")}>
              <HeartHandshake className="w-4 h-4 text-[#8065C7]" /> Manage Partner Sharing Permissions
            </Button>
            <Button type="submit">Save Preferences</Button>
          </div>
        </Card>
      </form>

      {/* Password & Data Management */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#8065C7]" />
            <h3 className="font-serif text-xl text-[#26232B]">Password Management</h3>
          </div>
          <form onSubmit={handleChangePassword} className="space-y-3">
            <Input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
            />
            <Input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
            />
            <Button type="submit" variant="secondary" className="w-full">Update Password</Button>
          </form>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#8065C7]" />
            <h3 className="font-serif text-xl text-[#26232B]">Your Data Controls</h3>
          </div>
          <p className="text-xs text-[#5E5768] leading-relaxed">
            Download a complete JSON copy of your records anytime, or permanently delete your account.
          </p>
          <Button type="button" variant="soft" onClick={handleExportJson} className="w-full">
            <Download className="w-4 h-4" /> Export Personal Data (JSON)
          </Button>
          <Button type="button" variant="danger" onClick={() => setDeleteOpen(true)} className="w-full">
            <Trash2 className="w-4 h-4" /> Delete Account
          </Button>
        </Card>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Harmonia Account?"
        subtitle="This permanently deletes your profile, cycle history, journals, and health records."
      >
        <div className="flex gap-3 justify-end pt-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleDeleteAccount}>Yes, Delete Permanently</Button>
        </div>
      </Modal>
    </div>
  );
};
