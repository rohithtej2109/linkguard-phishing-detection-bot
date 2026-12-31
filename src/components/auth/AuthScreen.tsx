"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  ArrowRight,
  Cpu,
  Layers,
  Radar,
  Zap,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
} from "lucide-react";
import type { UserProfile } from "@/types/linkguard";
import type { DashboardBundle } from "@/lib/dashboard-data";
import { apiFetch, safeJson, setSessionToken } from "@/lib/client-api";

export function AuthScreen({
  onAuthenticated,
  initialNotice,
}: {
  onAuthenticated: (
    user: UserProfile,
    dashboard?: DashboardBundle | null
  ) => void;
  initialNotice?: string | null;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");

  const [loginEmail, setLoginEmail] = useState("analyst@linkguard.io");
  const [loginPassword, setLoginPassword] = useState("LinkGuard2026!");

  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialNotice ?? null);
  const [loading, setLoading] = useState(false);

  const email = mode === "login" ? loginEmail : regEmail;
  const password = mode === "login" ? loginPassword : regPassword;

  async function performAuth(
    endpoint: string,
    payload: Record<string, string>
  ) {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await safeJson<{
        user?: UserProfile;
        sessionToken?: string;
        dashboard?: DashboardBundle;
        error?: string;
      }>(res);

      if (!res.ok || !data?.user) {
        setError(
          data?.error ?? `Authentication failed (HTTP ${res.status}).`
        );
        return;
      }

      if (data.sessionToken) {
        setSessionToken(data.sessionToken);
      }

      onAuthenticated(data.user, data.dashboard ?? null);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Connection error: ${err.message}`
          : "Network error while connecting to LinkGuard Auth.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "login") {
      const trimmedEmail = loginEmail.trim();
      if (!trimmedEmail || !trimmedEmail.includes("@")) {
        setError("Please enter a valid work email address.");
        return;
      }
      if (!loginPassword) {
        setError("Please enter your password.");
        return;
      }
      await performAuth("/api/auth/login", {
        email: trimmedEmail,
        password: loginPassword,
      });
    } else {
      const trimmedName = regName.trim();
      const trimmedEmail = regEmail.trim();
      if (trimmedName.length < 2) {
        setError("Full name must be at least 2 characters.");
        return;
      }
      if (!trimmedEmail || !trimmedEmail.includes("@")) {
        setError("Please enter a valid email address.");
        return;
      }
      if (regPassword.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
      await performAuth("/api/auth/register", {
        name: trimmedName,
        email: trimmedEmail,
        password: regPassword,
      });
    }
  }

  async function handleDemoLogin(demoEmail: string) {
    setLoginEmail(demoEmail);
    setLoginPassword("LinkGuard2026!");
    await performAuth("/api/auth/login", {
      email: demoEmail,
      password: "LinkGuard2026!",
    });
  }

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F8FAFC] flex flex-col-reverse lg:flex-row">
      {/* Left Tactical Hero Column (below card on narrow screens, left side on desktop) */}
      <div className="relative flex-1 overflow-hidden border-t border-[#1F2937] lg:border-t-0 lg:border-r bg-[radial-gradient(ellipse_at_top_left,rgba(0,209,255,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.08),transparent_50%)] p-6 sm:p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[#00D1FF]/30 bg-[#00D1FF]/10 px-3.5 py-1.5 text-xs font-medium text-[#00D1FF]">
            <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
            7-Layer Phishing Detection Engine · v2.4 Ensemble
          </div>

          <div className="mt-6 hidden lg:flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#00D1FF]/30 bg-[#121826] shadow-[0_0_25px_rgba(0,209,255,0.18)]">
              <ShieldCheck className="h-6 w-6 text-[#00D1FF]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
                LinkGuard
              </h1>
              <p className="text-xs font-mono uppercase tracking-widest text-[#64748B]">
                Anti-Phishing Bot &amp; SOC Console
              </p>
            </div>
          </div>

          <h2 className="mt-6 lg:mt-8 max-w-xl text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl lg:text-4xl leading-tight">
            Real-time phishing &amp; spam defense for{" "}
            <span className="text-[#00D1FF]">Telegram, Discord &amp; Slack</span>.
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#94A3B8]">
            Scan every link posted in group channels with layered lexical ML,
            homograph/shortener de-obfuscation, threat intelligence, Playwright
            sandboxed browser forensics, and SHAP explainability.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 max-w-xl">
            <div className="rounded-xl border border-[#1F2937] bg-[#121826]/80 p-4">
              <div className="flex items-center gap-2 text-[#00D1FF]">
                <Layers className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  7-Layer Pipeline
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
                Fast lexical &amp; typosquatting filters first; Playwright
                headless sandbox only when needed.
              </p>
            </div>
            <div className="rounded-xl border border-[#1F2937] bg-[#121826]/80 p-4">
              <div className="flex items-center gap-2 text-[#10B981]">
                <Cpu className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  97.4% Precision @ 0.28% FPR
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
                Time + domain-split evaluation with SHAP attributions and
                false-positive feedback retraining.
              </p>
            </div>
            <div className="rounded-xl border border-[#1F2937] bg-[#121826]/80 p-4">
              <div className="flex items-center gap-2 text-[#F59E0B]">
                <Radar className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  SSRF Guard &amp; Campaign Clustering
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
                Blocks RFC1918 &amp; cloud metadata probes while clustering
                active phishing kits by ASN &amp; TLS cert.
              </p>
            </div>
            <div className="rounded-xl border border-[#1F2937] bg-[#121826]/80 p-4">
              <div className="flex items-center gap-2 text-[#38BDF8]">
                <Zap className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Live Bot Demo Simulator
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
                Post malicious links or{" "}
                <code className="font-mono text-[#F8FAFC]">/scan &lt;url&gt;</code>{" "}
                in live simulated channels and watch instant enforcement.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-6 border-t border-[#1F2937] pt-5 text-xs font-mono text-[#64748B]">
          <span>MEDIAN LATENCY: 176ms</span>
          <span>CACHE HIT: ~16ms</span>
          <span>SSRF GUARD: ENFORCED</span>
        </div>
      </div>

      {/* Right Auth Card Column (TOP on narrow screens so Sign-In is immediately visible!) */}
      <div className="flex w-full flex-col items-center justify-center p-5 sm:p-8 lg:w-[490px] lg:p-10">
        {/* Compact Mobile / Split-View Brand Header */}
        <div className="mb-5 flex items-center gap-3 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00D1FF]/35 bg-[#121826] shadow-[0_0_20px_rgba(0,209,255,0.18)]">
            <ShieldCheck className="h-5 w-5 text-[#00D1FF]" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
              LinkGuard
            </h1>
            <p className="text-[10px] font-mono uppercase tracking-widest text-[#64748B]">
              Anti-Phishing Bot &amp; SOC Console
            </p>
          </div>
        </div>

        <div className="w-full max-w-md rounded-2xl border border-[#1F2937] bg-[#121826] p-6 sm:p-7 shadow-2xl">
          <div className="flex rounded-lg border border-[#1F2937] bg-[#0B0F17] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`flex-1 rounded-md py-2 text-xs font-semibold transition ${
                mode === "login"
                  ? "bg-[#1A2234] text-[#F8FAFC] shadow"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`flex-1 rounded-md py-2 text-xs font-semibold transition ${
                mode === "register"
                  ? "bg-[#1A2234] text-[#F8FAFC] shadow"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="mt-5">
            <h3 className="text-lg font-semibold text-[#F8FAFC]">
              {mode === "login"
                ? "Sign in to Security Console"
                : "Register Analyst Account"}
            </h3>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {mode === "login"
                ? "Access connected bots, scan forensics, and policy controls."
                : "Create a persistent analyst workspace in PostgreSQL."}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2.5 text-xs text-[#FCA5A5]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                  <input
                    type="text"
                    autoComplete="name"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] py-2.5 pl-9 pr-3 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00D1FF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Work Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) =>
                    mode === "login"
                      ? setLoginEmail(e.target.value)
                      : setRegEmail(e.target.value)
                  }
                  placeholder="analyst@linkguard.io"
                  className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] py-2.5 pl-9 pr-3 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00D1FF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) =>
                    mode === "login"
                      ? setLoginPassword(e.target.value)
                      : setRegPassword(e.target.value)
                  }
                  placeholder={
                    mode === "register"
                      ? "At least 6 characters"
                      : "••••••••••••"
                  }
                  className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] py-2.5 pl-9 pr-10 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00D1FF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 text-[#64748B] hover:text-[#CBD5E1]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#00D1FF] py-2.5 text-sm font-semibold text-[#0B0F17] transition hover:bg-[#38BDF8] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === "login" ? "Signing in..." : "Creating account..."}
                </>
              ) : (
                <>
                  {mode === "login" ? "Sign In" : "Create Account"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 border-t border-[#1F2937] pt-4 space-y-2">
            <button
              type="button"
              onClick={() => handleDemoLogin("analyst@linkguard.io")}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#00D1FF]/35 bg-[#00D1FF]/10 py-2.5 text-xs font-semibold text-[#00D1FF] transition hover:bg-[#00D1FF]/20 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              One-Click Demo Access (Alex Rivera · SOC Admin)
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin("maya@linkguard.io")}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#2A3449] bg-[#0B0F17] py-2 text-[11px] font-medium text-[#CBD5E1] transition hover:border-[#00D1FF]/35 hover:text-[#F8FAFC] disabled:opacity-60"
            >
              Demo Analyst (Maya Chen · Threat Analyst)
            </button>
            <p className="pt-1 text-center font-mono text-[11px] text-[#64748B]">
              Demo: analyst@linkguard.io / LinkGuard2026!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
