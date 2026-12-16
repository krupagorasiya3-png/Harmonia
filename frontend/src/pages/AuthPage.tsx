import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, HeartHandshake, Lock, Mail, ShieldCheck, Sparkles, User as UserIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import type { User } from "../types";
import { HarmoniaLogo } from "../components/layout/HarmoniaLogo";
import { Badge, Button, Card, Input, Modal } from "../components/ui/Primitives";

export const AuthPage: React.FC = () => {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Forgot password modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [forgotMsg, setForgotMsg] = useState("");
  const [demoResetCode, setDemoResetCode] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        const res = await apiRequest<{ access_token: string; user: User }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password, remember_me: rememberMe }),
        });
        loginWithToken(res.access_token, res.user, rememberMe);
        navigate(res.user.onboarding_completed ? "/dashboard" : "/onboarding");
      } else {
        if (password !== confirmPassword) {
          setError("Passwords do not match.");
          setSubmitting(false);
          return;
        }
        const res = await apiRequest<{ access_token: string; user: User }>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            full_name: fullName,
            email,
            password,
            confirm_password: confirmPassword,
          }),
        });
        loginWithToken(res.access_token, res.user, true);
        navigate("/onboarding");
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: "user" | "partner" = "user") => {
    setError("");
    setSubmitting(true);
    try {
      const res = await apiRequest<{ access_token: string; user: User }>(`/api/auth/demo-login?role=${role}`, {
        method: "POST",
      });
      loginWithToken(res.access_token, res.user, true);
      navigate(role === "partner" ? "/partner" : "/dashboard");
    } catch (err: any) {
      setError(err.message || "Demo login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async () => {
    setForgotMsg("");
    try {
      const res = await apiRequest<{ message: string; demo_reset_token?: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: forgotEmail }),
      });
      setForgotMsg(res.message);
      if (res.demo_reset_token) {
        setDemoResetCode(res.demo_reset_token);
        setResetToken(res.demo_reset_token);
      }
    } catch (err: any) {
      setForgotMsg(err.message || "Could not process request.");
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: forgotEmail,
          reset_token: resetToken,
          new_password: newPassword,
        }),
      });
      setForgotMsg(res.message);
      setTimeout(() => {
        setForgotOpen(false);
        setEmail(forgotEmail);
      }, 1000);
    } catch (err: any) {
      setForgotMsg(err.message || "Could not reset password.");
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col lg:flex-row">
      {/* Left Narrative Panel */}
      <div className="lg:w-[48%] bg-gradient-to-br from-[#F3EFFD] via-[#FAF9F6] to-[#F5DCE7]/50 p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#EBE6F2]">
        <HarmoniaLogo size="lg" />

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="my-10 lg:my-0 max-w-lg"
        >
          <Badge tone="lavender" className="mb-4">
            <Sparkles className="w-3 h-3" /> Women's Health & Emotional Intelligence
          </Badge>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#26232B] leading-[1.15]">
            Your AI Companion for Every Phase of Womanhood.
          </h1>
          <p className="text-[#5E5768] text-base mt-5 leading-relaxed">
            Harmonia gently brings together cycle tracking, PCOD/PCOS wellness support, mood reflections,
            personalized nutrition, and multilingual AI conversations—designed around trust, comfort, and clarity.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-8">
            <div className="p-4 rounded-2xl bg-white/85 border border-[#EBE6F2]">
              <ShieldCheck className="w-5 h-5 text-[#8065C7] mb-2" />
              <h3 className="font-sans font-semibold text-sm text-[#26232B]">Private by Design</h3>
              <p className="text-xs text-[#5E5768] mt-1 leading-relaxed">
                Your journals and AI chats are never shared unless you explicitly turn permissions on.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white/85 border border-[#EBE6F2]">
              <HeartHandshake className="w-5 h-5 text-[#A8B9A2] mb-2" />
              <h3 className="font-sans font-semibold text-sm text-[#26232B]">Honest Guidance</h3>
              <p className="text-xs text-[#5E5768] mt-1 leading-relaxed">
                Statistical cycle windows with clear uncertainty—never false medical promises.
              </p>
            </div>
          </div>
        </motion.div>

        <p className="text-xs text-[#8B8396]">
          "More Than Tracking. A Companion That Understands."
        </p>
      </div>

      {/* Right Auth Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <Card className="w-full max-w-md p-7 sm:p-8 shadow-card">
          <div className="flex rounded-xl bg-[#F5F1EC] p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${
                mode === "login" ? "bg-white text-[#26232B] shadow-xs" : "text-[#5E5768]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${
                mode === "register" ? "bg-white text-[#26232B] shadow-xs" : "text-[#5E5768]"
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="font-serif text-2xl text-[#26232B]">
            {mode === "login" ? "Welcome back" : "Begin your Harmonia space"}
          </h2>
          <p className="text-sm text-[#5E5768] mt-1 mb-6">
            {mode === "login"
              ? "Sign in to continue your wellness journey."
              : "Set up a private account tailored to your comfort."}
          </p>

          {error && (
            <div className="mb-4 rounded-xl bg-[#FAF0F3] border border-[#EBCBD5] px-3.5 py-2.5 text-xs text-[#9E3F5A]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Full Name</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#8B8396] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ananya Sharma"
                    className="pl-10"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8B8396] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8B8396] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="pl-10"
                />
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-[#5E5768] mb-1.5">Confirm Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8B8396] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="pl-10"
                  />
                </div>
              </div>
            )}

            {mode === "login" && (
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-[#5E5768] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#C7B8EA] text-[#8065C7] focus:ring-[#A78BFA]"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(email);
                    setForgotOpen(true);
                  }}
                  className="text-[#8065C7] font-medium hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <Button type="submit" disabled={submitting} className="w-full" size="lg">
              {submitting ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {/* Demo Account Access */}
          <div className="mt-6 pt-6 border-t border-[#F0ECF6]">
            <p className="text-xs font-medium text-[#5E5768] text-center mb-3">
              Explore immediately with realistic demonstration data
            </p>
            <div className="space-y-2">
              <Button
                type="button"
                variant="soft"
                onClick={() => handleDemoLogin("user")}
                disabled={submitting}
                className="w-full"
              >
                <Sparkles className="w-4 h-4" /> Try Demo Account (Ananya)
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleDemoLogin("partner")}
                disabled={submitting}
                className="w-full"
                size="sm"
              >
                <HeartHandshake className="w-3.5 h-3.5 text-[#8065C7]" /> Demo Partner View (Arjun)
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Password"
        subtitle="Generate a password reset token for your account."
      >
        <div className="space-y-4">
          {forgotMsg && (
            <div className="rounded-xl bg-[#F3EFFD] border border-[#DFD4FA] p-3 text-xs text-[#5B41A3]">
              {forgotMsg}
              {demoResetCode && (
                <div className="mt-1 font-mono font-semibold text-[#26232B]">
                  Reset Token: {demoResetCode}
                </div>
              )}
            </div>
          )}
          <div className="flex gap-2">
            <Input
              type="email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="Enter your email"
            />
            <Button type="button" variant="secondary" onClick={handleRequestReset}>
              Get Token
            </Button>
          </div>
          <form onSubmit={handleConfirmReset} className="space-y-3 pt-2 border-t border-[#F0ECF6]">
            <Input
              required
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              placeholder="Paste reset token"
            />
            <Input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
            />
            <Button type="submit" className="w-full">
              Update Password
            </Button>
          </form>
        </div>
      </Modal>
    </div>
  );
};
