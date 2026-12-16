import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Globe,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import { LANGUAGES, cn } from "../lib/utils";
import { Badge, Button, Card } from "../components/ui/Primitives";

interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  language: string;
  is_demo_ai?: boolean;
  model_label?: string | null;
  created_at: string;
}

interface ChatSession {
  id: number;
  title: string;
  language: string;
  context_topic?: string | null;
  updated_at: string;
}

const WELCOME_MSG =
  "Hello! I'm Harmonia, your personal wellness companion. You can talk to me about your health, your feelings, or simply how your day is going. I'm here to listen.";

const SUGGESTED_PROMPTS = [
  "I've been feeling emotionally overwhelmed.",
  "Help me understand PCOS.",
  "Give me some healthy meal ideas.",
  "I want to track my symptoms.",
  "Help me relax today.",
  "Aaje mane bahu mood swings thai rahya chhe.",
];

export const AICompanionPage: React.FC = () => {
  const { language: globalLang } = useAuth();
  const location = useLocation();
  const prefillState = (location.state || {}) as { prefillTopic?: string; prefillPrompt?: string };

  const [aiStatus, setAiStatus] = useState<{ has_real_llm: boolean; mode_label: string } | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatLang, setChatLang] = useState(globalLang || "en");
  const [input, setInput] = useState(prefillState.prefillPrompt || "");
  const [contextTopic, setContextTopic] = useState<string | undefined>(prefillState.prefillTopic);
  const [typing, setTyping] = useState(false);
  const [crisisBanner, setCrisisBanner] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  const loadSessions = async () => {
    const [statusRes, sessRes] = await Promise.all([
      apiRequest<{ has_real_llm: boolean; mode_label: string }>("/api/ai/status"),
      apiRequest<{ sessions: ChatSession[] }>("/api/ai/sessions"),
    ]);
    setAiStatus(statusRes);
    setSessions(sessRes.sessions);
    if (sessRes.sessions.length > 0 && !activeSessionId) {
      selectSession(sessRes.sessions[0].id);
    }
  };

  const selectSession = async (sessionId: number) => {
    setActiveSessionId(sessionId);
    const res = await apiRequest<{ session: ChatSession; messages: ChatMessage[] }>(
      `/api/ai/sessions/${sessionId}/messages`
    );
    setMessages(res.messages);
    if (res.session.language) setChatLang(res.session.language);
  };

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    if (prefillState.prefillPrompt) {
      setInput(prefillState.prefillPrompt);
      setContextTopic(prefillState.prefillTopic);
    }
  }, [prefillState.prefillPrompt, prefillState.prefillTopic]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  const handleNewChat = async () => {
    const res = await apiRequest<{ id: number; title: string; language: string }>("/api/ai/sessions", {
      method: "POST",
      body: JSON.stringify({ title: "New Conversation", language: chatLang }),
    });
    await loadSessions();
    await selectSession(res.id);
    setCrisisBanner(false);
  };

  const handleClearChat = async () => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }
    await apiRequest(`/api/ai/sessions/${activeSessionId}`, { method: "DELETE" });
    setActiveSessionId(null);
    setMessages([]);
    setCrisisBanner(false);
    const sessRes = await apiRequest<{ sessions: ChatSession[] }>("/api/ai/sessions");
    setSessions(sessRes.sessions);
    if (sessRes.sessions.length > 0) {
      selectSession(sessRes.sessions[0].id);
    }
  };

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || typing) return;
    setInput("");

    const optimisticUser: ChatMessage = {
      id: Date.now(),
      role: "user",
      content: text,
      language: chatLang,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setTyping(true);

    try {
      const res = await apiRequest<{
        session_id: number;
        user_message: ChatMessage;
        assistant_message: ChatMessage;
        crisis_detected: boolean;
      }>("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({
          session_id: activeSessionId,
          content: text,
          language: chatLang,
          context_topic: contextTopic,
        }),
      });
      setContextTopic(undefined);
      if (!activeSessionId) {
        setActiveSessionId(res.session_id);
        const sessRes = await apiRequest<{ sessions: ChatSession[] }>("/api/ai/sessions");
        setSessions(sessRes.sessions);
      }
      setMessages((prev) => [...prev.slice(0, -1), res.user_message, res.assistant_message]);
      if (res.crisis_detected) setCrisisBanner(true);
    } finally {
      setTyping(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl text-[#26232B]">Harmonia AI Companion</h1>
          <p className="text-xs sm:text-sm text-[#5E5768]">
            Empathetic, multilingual support for your emotional & everyday wellness.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {aiStatus && (
            <Badge tone={aiStatus.has_real_llm ? "sage" : "amber"}>
              <Sparkles className="w-3 h-3" />
              {aiStatus.has_real_llm ? aiStatus.mode_label : "Demo Contextual Assistant"}
            </Badge>
          )}
          <div className="flex items-center gap-1.5 rounded-xl border border-[#E4DDF0] bg-white px-3 py-1.5">
            <Globe className="w-3.5 h-3.5 text-[#8065C7]" />
            <select
              aria-label="Conversation language"
              value={chatLang}
              onChange={(e) => setChatLang(e.target.value)}
              className="text-xs font-medium bg-transparent focus:outline-none cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>
          <Button variant="secondary" size="sm" onClick={handleNewChat}>
            <MessageSquarePlus className="w-3.5 h-3.5" /> New Chat
          </Button>
          <Button variant="ghost" size="sm" onClick={handleClearChat}>
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </Button>
        </div>
      </div>

      {crisisBanner && (
        <div className="rounded-2xl bg-[#FAF0F3] border border-[#E5B8C6] p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#9E3F5A] shrink-0 mt-0.5" />
          <div className="text-xs text-[#26232B] leading-relaxed">
            <strong>Immediate Support Available:</strong> If you are in crisis, please contact Tele-MANAS (India) at{" "}
            <strong>14416</strong>, iCall at <strong>+91 9152987821</strong>, or <strong>988</strong> (US/Canada), or your local emergency service.
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Conversation History Sidebar */}
        <Card className="p-4 lg:col-span-1 h-fit lg:h-[620px] flex flex-col">
          <h3 className="font-serif text-base text-[#26232B] mb-3">Conversations</h3>
          <div className="space-y-1.5 overflow-y-auto flex-1 max-h-48 lg:max-h-none">
            {sessions.length === 0 ? (
              <p className="text-xs text-[#8B8396]">Your conversations will appear here.</p>
            ) : (
              sessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => selectSession(s.id)}
                  className={cn(
                    "w-full text-left px-3 py-2.5 rounded-xl text-xs transition border",
                    activeSessionId === s.id
                      ? "bg-[#F3EFFD] border-[#DFD4FA] text-[#5B41A3] font-medium"
                      : "bg-[#FAF9F6] border-transparent text-[#5E5768] hover:bg-[#F5F1EC]"
                  )}
                >
                  <p className="truncate">{s.title}</p>
                  <span className="text-[10px] text-[#8B8396] uppercase">{s.language}</span>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Main Chat Area */}
        <Card className="lg:col-span-3 flex flex-col h-[620px] overflow-hidden">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gradient-to-b from-[#FAF9F6]/60 to-white">
            {messages.length === 0 && (
              <div className="flex items-start gap-3 max-w-xl">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#A78BFA] to-[#8065C7] text-white flex items-center justify-center shrink-0 mt-1">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="rounded-2xl rounded-tl-sm bg-[#F3EFFD] border border-[#E6DDFB] px-4 py-3 text-sm text-[#26232B] leading-relaxed">
                  {WELCOME_MSG}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("flex gap-3", m.role === "user" ? "justify-end" : "justify-start")}
              >
                {m.role === "assistant" && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#A78BFA] to-[#8065C7] text-white flex items-center justify-center shrink-0 mt-1">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={cn(
                    "max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line",
                    m.role === "user"
                      ? "bg-[#8065C7] text-white rounded-tr-sm"
                      : "bg-[#F7F4FC] border border-[#E6DDFB] text-[#26232B] rounded-tl-sm"
                  )}
                >
                  {m.content}
                  <div
                    className={cn(
                      "mt-1.5 flex items-center gap-2 text-[10px]",
                      m.role === "user" ? "text-white/75 justify-end" : "text-[#8B8396]"
                    )}
                  >
                    <span>
                      {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    {m.role === "assistant" && m.model_label && <span>• {m.model_label}</span>}
                  </div>
                </div>
              </motion.div>
            ))}

            {typing && (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#A78BFA] to-[#8065C7] text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="rounded-2xl bg-[#F3EFFD] px-4 py-3 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#8065C7] animate-bounce" />
                  <span className="w-2 h-2 rounded-full bg-[#8065C7] animate-bounce [animation-delay:0.15s]" />
                  <span className="w-2 h-2 rounded-full bg-[#8065C7] animate-bounce [animation-delay:0.3s]" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Suggested Prompts */}
          <div className="px-4 py-2.5 border-t border-[#F2EEF8] bg-[#FAF9F6] flex gap-2 overflow-x-auto">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => sendMessage(p)}
                className="shrink-0 px-3 py-1.5 rounded-full bg-white border border-[#E4DDF0] text-xs text-[#5E5768] hover:border-[#8065C7] hover:text-[#664BB3] transition"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3.5 border-t border-[#EBE6F2] bg-white flex items-center gap-2.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message Harmonia in ${LANGUAGES.find((l) => l.code === chatLang)?.label || "English"}...`}
              className="flex-1 rounded-xl border border-[#E4DDF0] bg-[#FAF9F6] px-4 py-2.5 text-sm text-[#26232B] placeholder:text-[#8B8396] focus:border-[#8065C7] focus:bg-white focus:outline-none"
            />
            <Button type="submit" disabled={!input.trim() || typing}>
              <Send className="w-4 h-4" /> Send
            </Button>
          </form>

          <div className="px-4 py-1.5 bg-[#FAF9F6] border-t border-[#F2EEF8] flex items-center gap-1.5 text-[11px] text-[#8B8396]">
            <AlertTriangle className="w-3 h-3 shrink-0 text-[#8065C7]" />
            Harmonia provides supportive wellness guidance, not medical diagnosis or medication changes.
          </div>
        </Card>
      </div>
    </div>
  );
};
