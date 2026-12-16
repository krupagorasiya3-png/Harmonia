import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { apiRequest } from "../lib/api";
import { formatDisplayDate } from "../lib/utils";
import { Badge, Button, Card, EmptyState, Input, Switch } from "../components/ui/Primitives";

interface Permissions {
  share_estimated_period_dates: boolean;
  share_period_status: boolean;
  share_mood_updates: boolean;
  share_selected_symptoms: boolean;
  share_educational_resources: boolean;
}

interface PartnerDashboardPayload {
  owner_name: string;
  permissions: Permissions;
  estimated_period_dates: {
    estimated_window_start: string;
    estimated_window_end: string;
    days_until_estimated_period: number | null;
    note: string;
  } | null;
  period_status: { is_currently_on_period: boolean; current_phase: string | null } | null;
  shared_mood: { mood: string; intensity: number; recorded_date: string } | null;
  shared_symptoms: Array<{ symptom_name: string; severity: number; recorded_date: string }> | null;
  educational_resources: Array<{ title: string; summary: string }> | null;
  support_suggestions: string[];
  shared_reminders: string[];
}

interface PartnerOverview {
  user_role: string;
  owner_connection: {
    connection_id: number;
    invitation_code: string;
    status: string;
    partner_name: string | null;
    partner_email: string | null;
    permissions: Permissions;
    partner_preview: PartnerDashboardPayload | null;
  } | null;
  partner_dashboard: PartnerDashboardPayload | null;
}

const PERMISSION_ITEMS: Array<{ key: keyof Permissions; title: string; desc: string }> = [
  {
    key: "share_estimated_period_dates",
    title: "Upcoming Estimated Period Window",
    desc: "Share statistical window estimates (never treated as guaranteed dates).",
  },
  {
    key: "share_period_status",
    title: "Current Period & Phase Status",
    desc: "Let your partner know when you're on your period or current phase.",
  },
  {
    key: "share_mood_updates",
    title: "Shared Mood Check-ins",
    desc: "Share your latest mood tag (private journal text is never shared).",
  },
  {
    key: "share_selected_symptoms",
    title: "Recent Physical Symptoms",
    desc: "Share recent symptom tags such as fatigue or cramps.",
  },
  {
    key: "share_educational_resources",
    title: "PCOD/PCOS & Support Resources",
    desc: "Show gentle educational guides for how partners can be supportive.",
  },
];

export const PartnerConnectPage: React.FC = () => {
  const [data, setData] = useState<PartnerOverview | null>(null);
  const [viewMode, setViewMode] = useState<"controls" | "partnerDashboard">("controls");
  const [inviteInput, setInviteInput] = useState("");
  const [partnerNameInput, setPartnerNameInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const loadPartner = async () => {
    const res = await apiRequest<PartnerOverview>("/api/partner");
    setData(res);
    if (res.user_role === "partner" || (!res.owner_connection && res.partner_dashboard)) {
      setViewMode("partnerDashboard");
    }
  };

  useEffect(() => {
    loadPartner();
  }, []);

  const handleGenerateInvite = async () => {
    await apiRequest("/api/partner/invite", { method: "POST" });
    setStatusMsg("New invitation code generated. All sharing permissions remain OFF by default.");
    loadPartner();
  };

  const handleConnectCode = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/api/partner/connect", {
        method: "POST",
        body: JSON.stringify({
          invitation_code: inviteInput,
          partner_name: partnerNameInput || undefined,
        }),
      });
      setInviteInput("");
      setPartnerNameInput("");
      setStatusMsg("Connection request submitted.");
      loadPartner();
    } catch (err: any) {
      setStatusMsg(err.message || "Could not connect with that code.");
    }
  };

  const handleRespond = async (action: "accept" | "reject" | "revoke") => {
    await apiRequest(`/api/partner/respond/${action}`, { method: "POST" });
    loadPartner();
  };

  const handleTogglePerm = async (key: keyof Permissions, nextVal: boolean) => {
    await apiRequest("/api/partner/permissions", {
      method: "PUT",
      body: JSON.stringify({ [key]: nextVal }),
    });
    loadPartner();
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const activePartnerDashboard =
    data?.partner_dashboard || data?.owner_connection?.partner_preview || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-[#26232B]">Partner Connect</h1>
          <p className="text-sm text-[#5E5768] mt-1">
            Optional, consent-first sharing so partners can understand and support your wellness gently.
          </p>
        </div>

        <div className="flex rounded-xl bg-[#F5F1EC] p-1 w-fit">
          <button
            onClick={() => setViewMode("controls")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
              viewMode === "controls" ? "bg-white text-[#26232B] shadow-xs" : "text-[#5E5768]"
            }`}
          >
            Sharing Controls
          </button>
          <button
            onClick={() => setViewMode("partnerDashboard")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
              viewMode === "partnerDashboard" ? "bg-white text-[#26232B] shadow-xs" : "text-[#5E5768]"
            }`}
          >
            Partner Dashboard View
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-[#F3EFFD] border border-[#DFD4FA] px-4 py-2.5 text-xs text-[#5B41A3]">
          {statusMsg}
        </div>
      )}

      {viewMode === "controls" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Connection Status & Invite */}
          <Card className="p-6 space-y-5">
            <div className="w-11 h-11 rounded-2xl bg-[#F3EFFD] text-[#8065C7] flex items-center justify-center">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl text-[#26232B]">Partner Invitation</h2>
              <p className="text-xs text-[#5E5768] mt-1 leading-relaxed">
                Share an invite code only when you feel ready. All permissions start disabled by default.
              </p>
            </div>

            {data?.owner_connection ? (
              <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#5E5768]">Status</span>
                  <Badge
                    tone={
                      data.owner_connection.status === "connected"
                        ? "sage"
                        : data.owner_connection.status === "pending"
                        ? "amber"
                        : "rose"
                    }
                    className="capitalize"
                  >
                    {data.owner_connection.status}
                  </Badge>
                </div>

                {data.owner_connection.partner_name && (
                  <div className="text-xs text-[#26232B]">
                    Partner: <strong>{data.owner_connection.partner_name}</strong>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#E4DDF0]">
                  <span className="font-mono text-xs font-semibold text-[#26232B]">
                    {data.owner_connection.invitation_code}
                  </span>
                  <button
                    onClick={() => copyCode(data.owner_connection!.invitation_code)}
                    className="text-xs text-[#8065C7] font-medium flex items-center gap-1"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {data.owner_connection.status === "pending" && (
                    <>
                      <Button size="sm" onClick={() => handleRespond("accept")} className="flex-1">
                        <Check className="w-3.5 h-3.5" /> Accept
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => handleRespond("reject")} className="flex-1">
                        <X className="w-3.5 h-3.5" /> Reject
                      </Button>
                    </>
                  )}
                  {data.owner_connection.status === "connected" && (
                    <Button size="sm" variant="danger" onClick={() => handleRespond("revoke")} className="w-full">
                      Revoke Connection
                    </Button>
                  )}
                </div>
              </div>
            ) : null}

            <Button variant="secondary" onClick={handleGenerateInvite} className="w-full">
              <UserPlus className="w-4 h-4" /> Generate New Invitation Code
            </Button>

            <form onSubmit={handleConnectCode} className="pt-4 border-t border-[#F2EEF8] space-y-2.5">
              <p className="text-xs font-medium text-[#26232B]">Or Join Using an Invitation Code</p>
              <Input
                required
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
                placeholder="Enter code (e.g. HARM-DEMO-2026)"
              />
              <Input
                value={partnerNameInput}
                onChange={(e) => setPartnerNameInput(e.target.value)}
                placeholder="Your name (optional)"
              />
              <Button type="submit" size="sm" variant="soft" className="w-full">
                Connect with Code
              </Button>
            </form>
          </Card>

          {/* Granular Permissions */}
          <Card className="lg:col-span-2 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-xl text-[#26232B]">Granular Sharing Permissions</h2>
                <p className="text-xs text-[#5E5768] mt-1">
                  You decide each category individually. Everything is off by default.
                </p>
              </div>
              <Badge tone="lavender">
                <ShieldCheck className="w-3 h-3" /> Woman-Controlled
              </Badge>
            </div>

            {data?.owner_connection ? (
              <div className="space-y-3">
                {PERMISSION_ITEMS.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#26232B]">{item.title}</p>
                      <p className="text-xs text-[#5E5768] mt-0.5">{item.desc}</p>
                    </div>
                    <Switch
                      checked={data.owner_connection!.permissions[item.key]}
                      onChange={(next) => handleTogglePerm(item.key, next)}
                      label={item.title}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Lock className="w-5 h-5" />}
                title="No partner connected yet"
                description="Generate an invitation code on the left when you're ready to configure sharing permissions."
              />
            )}

            <div className="p-4 rounded-2xl bg-[#F3EFFD]/50 border border-[#E4DAFA] flex items-start gap-2.5 text-xs text-[#5E5768]">
              <Lock className="w-4 h-4 text-[#8065C7] shrink-0 mt-0.5" />
              Private journal reflections and Harmonia AI Companion conversations are strictly excluded from partner sharing.
            </div>
          </Card>
        </div>
      ) : (
        /* Separate Partner Dashboard View */
        <div className="space-y-6">
          {!activePartnerDashboard ? (
            <Card className="p-8">
              <EmptyState
                icon={<HeartHandshake className="w-6 h-6" />}
                title="No active partner connection to display"
                description="Connect using an invitation code or accept a partner connection under Sharing Controls first."
              />
            </Card>
          ) : (
            <>
              <Card className="p-6 bg-gradient-to-br from-[#F3EFFD]/70 via-white to-[#FAF0F3]/40">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <Badge tone="lavender" className="mb-2">Partner Support Space</Badge>
                    <h2 className="font-serif text-2xl text-[#26232B]">
                      Supporting {activePartnerDashboard.owner_name}
                    </h2>
                    <p className="text-xs text-[#5E5768] mt-1">
                      Showing only the wellness updates {activePartnerDashboard.owner_name} has explicitly chosen to share.
                    </p>
                  </div>
                </div>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <Card className="p-5">
                  <span className="text-xs text-[#8B8396]">Estimated Period Window</span>
                  {activePartnerDashboard.estimated_period_dates ? (
                    <div className="mt-2">
                      <p className="text-sm font-semibold text-[#26232B]">
                        {formatDisplayDate(activePartnerDashboard.estimated_period_dates.estimated_window_start)} –{" "}
                        {formatDisplayDate(activePartnerDashboard.estimated_period_dates.estimated_window_end)}
                      </p>
                      <p className="text-[11px] text-[#5E5768] mt-1">
                        {activePartnerDashboard.estimated_period_dates.note}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#8B8396] mt-2 flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> Not shared
                    </p>
                  )}
                </Card>

                <Card className="p-5">
                  <span className="text-xs text-[#8B8396]">Period Status</span>
                  {activePartnerDashboard.period_status ? (
                    <div className="mt-2">
                      <Badge tone={activePartnerDashboard.period_status.is_currently_on_period ? "rose" : "lavender"}>
                        {activePartnerDashboard.period_status.current_phase || "Active"}
                      </Badge>
                    </div>
                  ) : (
                    <p className="text-xs text-[#8B8396] mt-2 flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> Not shared
                    </p>
                  )}
                </Card>

                <Card className="p-5">
                  <span className="text-xs text-[#8B8396]">Shared Mood Update</span>
                  {activePartnerDashboard.shared_mood ? (
                    <div className="mt-2">
                      <p className="text-base font-semibold text-[#26232B] capitalize">
                        {activePartnerDashboard.shared_mood.mood}
                      </p>
                      <p className="text-[11px] text-[#5E5768]">
                        {formatDisplayDate(activePartnerDashboard.shared_mood.recorded_date)}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#8B8396] mt-2 flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> Not shared
                    </p>
                  )}
                </Card>

                <Card className="p-5">
                  <span className="text-xs text-[#8B8396]">Shared Symptoms</span>
                  {activePartnerDashboard.shared_symptoms ? (
                    <div className="mt-2 space-y-1">
                      {activePartnerDashboard.shared_symptoms.length > 0 ? (
                        activePartnerDashboard.shared_symptoms.slice(0, 3).map((s, idx) => (
                          <p key={idx} className="text-xs font-medium text-[#26232B]">
                            • {s.symptom_name} ({s.severity}/5)
                          </p>
                        ))
                      ) : (
                        <p className="text-xs text-[#5E5768]">None logged recently</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#8B8396] mt-2 flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> Not shared
                    </p>
                  )}
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="w-4 h-4 text-[#8065C7]" />
                    <h3 className="font-serif text-xl text-[#26232B]">Gentle Support Suggestions</h3>
                  </div>
                  <div className="space-y-2.5">
                    {activePartnerDashboard.support_suggestions.map((sug, i) => (
                      <div key={i} className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] text-xs text-[#26232B] leading-relaxed">
                        {sug}
                      </div>
                    ))}
                    {activePartnerDashboard.shared_reminders.map((rem, i) => (
                      <div key={`r-${i}`} className="p-3.5 rounded-2xl bg-[#F3EFFD] border border-[#E4DAFA] text-xs text-[#5B41A3]">
                        {rem}
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-6">
                  <div className="flex items-center gap-2 mb-3">
                    <BookOpen className="w-4 h-4 text-[#8065C7]" />
                    <h3 className="font-serif text-xl text-[#26232B]">PCOD/PCOS Educational Resources</h3>
                  </div>
                  {activePartnerDashboard.educational_resources ? (
                    <div className="space-y-3">
                      {activePartnerDashboard.educational_resources.map((res, i) => (
                        <div key={i} className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
                          <h4 className="text-xs font-semibold text-[#26232B]">{res.title}</h4>
                          <p className="text-xs text-[#5E5768] mt-1 leading-relaxed">{res.summary}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={<Lock className="w-5 h-5" />}
                      title="Educational resources permission is off"
                      description="When enabled under Sharing Controls, supportive partner guides appear here."
                    />
                  )}
                </Card>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
