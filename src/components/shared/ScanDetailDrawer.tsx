"use client";

import React, { useState } from "react";
import {
  X,
  ShieldCheck,
  ShieldX,
  AlertTriangle,
  Globe,
  Cpu,
  Lock,
  Monitor,
  MessageSquareWarning,
  Link2,
  ArrowRight,
  Flag,
  RefreshCw,
  Trash2,
  CheckCircle2,
  Clock,
  Zap,
  Sparkles,
  Server,
} from "lucide-react";
import type { ScanRecord } from "@/types/linkguard";
import {
  VerdictBadge,
  PlatformBadge,
  ActionBadge,
  formatRelativeTime,
} from "./VerdictBadge";

interface ScanDetailDrawerProps {
  scan: ScanRecord | null;
  onClose: () => void;
  onCreatePolicy: (domain: string, ruleType: "allow" | "block") => Promise<void>;
  onSubmitFeedback: (
    scanId: number,
    reportType: "false_positive" | "false_negative",
    expectedVerdict: "safe" | "suspicious" | "malicious",
    notes: string
  ) => Promise<void>;
  onRescan: (url: string) => Promise<void>;
  onDelete: (scanId: number) => Promise<void>;
}

export function ScanDetailDrawer({
  scan,
  onClose,
  onCreatePolicy,
  onSubmitFeedback,
  onRescan,
  onDelete,
}: ScanDetailDrawerProps) {
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [reportType, setReportType] = useState<
    "false_positive" | "false_negative"
  >("false_positive");
  const [expectedVerdict, setExpectedVerdict] = useState<
    "safe" | "suspicious" | "malicious"
  >("safe");
  const [feedbackNotes, setFeedbackNotes] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);

  if (!scan) return null;

  const p = scan.pipelineData;
  const maxAbsShap = Math.max(
    0.35,
    ...p.layer6_ml.shapFeatures.map((f) => Math.abs(f.impact))
  );

  async function runAction(key: string, fn: () => Promise<void>) {
    setBusyAction(key);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleFeedbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!scan || feedbackNotes.trim().length < 5) return;
    await runAction("feedback", async () => {
      await onSubmitFeedback(
        scan.id,
        reportType,
        expectedVerdict,
        feedbackNotes.trim()
      );
      setFeedbackNotes("");
      setShowFeedbackForm(false);
    });
  }

  const scoreRingColor =
    scan.riskScore >= 75
      ? "text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/10"
      : scan.riskScore >= 40
      ? "text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10"
      : "text-[#10B981] border-[#10B981]/40 bg-[#10B981]/10";

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-3xl flex-col border-l border-[#1F2937] bg-[#0B0F17] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#1F2937] bg-[#121826] px-6 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <VerdictBadge verdict={scan.verdict} size="md" />
              <PlatformBadge platform={scan.groupPlatform ?? scan.source} />
              <ActionBadge action={scan.actionTaken} />
              {scan.cacheHit && (
                <span className="inline-flex items-center gap-1 rounded border border-[#00D1FF]/30 bg-[#00D1FF]/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[#00D1FF]">
                  <Zap className="h-3 w-3" />
                  CACHE HIT · {scan.latencyMs}ms
                </span>
              )}
              {!scan.cacheHit && (
                <span className="inline-flex items-center gap-1 rounded border border-[#2A3449] bg-[#1A2234] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                  <Clock className="h-3 w-3" />
                  {scan.latencyMs}ms
                </span>
              )}
              {scan.ssrfBlocked && (
                <span className="inline-flex items-center gap-1 rounded border border-[#EF4444]/40 bg-[#EF4444]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FCA5A5]">
                  SSRF GUARD BLOCKED
                </span>
              )}
            </div>
            <h2 className="mt-2.5 truncate font-mono text-sm font-semibold text-[#F8FAFC]">
              {scan.normalizedUrl}
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Scan #{scan.id} · Submitted by{" "}
              <span className="text-[#CBD5E1]">{scan.submittedBy}</span>
              {scan.groupName ? ` in ${scan.groupName}` : ""} ·{" "}
              {formatRelativeTime(scan.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div
              className={`flex h-14 w-14 flex-col items-center justify-center rounded-xl border font-mono ${scoreRingColor}`}
            >
              <span className="text-lg font-bold leading-none tabular-nums">
                {scan.riskScore}
              </span>
              <span className="mt-0.5 text-[9px] uppercase tracking-wider opacity-80">
                RISK
              </span>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg border border-[#1F2937] bg-[#1A2234] p-2 text-[#94A3B8] hover:text-[#F8FAFC]"
              aria-label="Close scan details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Forensics Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Natural Language Explanation Box */}
          <div className="rounded-xl border border-[#2A3449] bg-[#121826] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00D1FF]">
              <Sparkles className="h-3.5 w-3.5" />
              Human-Readable Verdict Explanation
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#F8FAFC]">
              {scan.explanation}
            </p>
            {scan.campaignName && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-1.5 text-xs text-[#FCA5A5]">
                <AlertTriangle className="h-3.5 w-3.5 text-[#EF4444]" />
                Clustered with Campaign:{" "}
                <span className="font-semibold text-[#F8FAFC]">
                  {scan.campaignName}
                </span>
              </div>
            )}
          </div>

          {/* Quick Analyst Actions Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                runAction("allow", () => onCreatePolicy(scan.domain, "allow"))
              }
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1.5 text-xs font-medium text-[#34D399] hover:bg-[#10B981]/20 disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Allowlist Domain
            </button>
            <button
              onClick={() =>
                runAction("block", () => onCreatePolicy(scan.domain, "block"))
              }
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-1.5 text-xs font-medium text-[#F87171] hover:bg-[#EF4444]/20 disabled:opacity-50"
            >
              <ShieldX className="h-3.5 w-3.5" />
              Blocklist Domain
            </button>
            <button
              onClick={() => {
                setReportType(
                  scan.verdict === "safe" ? "false_negative" : "false_positive"
                );
                setExpectedVerdict(
                  scan.verdict === "safe" ? "malicious" : "safe"
                );
                setShowFeedbackForm((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-1.5 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/20"
            >
              <Flag className="h-3.5 w-3.5" />
              Report Misclassification
            </button>
            <button
              onClick={() => runAction("rescan", () => onRescan(scan.rawInput))}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3449] bg-[#1A2234] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#00D1FF]/40 hover:text-[#F8FAFC] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  busyAction === "rescan" ? "animate-spin" : ""
                }`}
              />
              Cold Re-Scan
            </button>
            <button
              onClick={() => runAction("delete", () => onDelete(scan.id))}
              disabled={busyAction !== null}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-[#2A3449] bg-[#1A2234] px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:border-[#EF4444]/40 hover:text-[#F87171] disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>

          {/* Inline Feedback Submission Panel */}
          {showFeedbackForm && (
            <form
              onSubmit={handleFeedbackSubmit}
              className="rounded-xl border border-[#F59E0B]/35 bg-[#121826] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#FBBF24]">
                  Submit Feedback to ML Retraining Queue
                </span>
                <button
                  type="button"
                  onClick={() => setShowFeedbackForm(false)}
                  className="text-xs text-[#64748B] hover:text-[#F8FAFC]"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Error Type
                  </label>
                  <select
                    value={reportType}
                    onChange={(e) =>
                      setReportType(
                        e.target.value as "false_positive" | "false_negative"
                      )
                    }
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                  >
                    <option value="false_positive">
                      False Positive (Legit link flagged)
                    </option>
                    <option value="false_negative">
                      False Negative (Threat missed)
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Expected Ground-Truth Verdict
                  </label>
                  <select
                    value={expectedVerdict}
                    onChange={(e) =>
                      setExpectedVerdict(
                        e.target.value as "safe" | "suspicious" | "malicious"
                      )
                    }
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                  >
                    <option value="safe">Safe</option>
                    <option value="suspicious">Suspicious</option>
                    <option value="malicious">Malicious</option>
                  </select>
                </div>
              </div>
              <textarea
                required
                minLength={5}
                rows={2}
                value={feedbackNotes}
                onChange={(e) => setFeedbackNotes(e.target.value)}
                placeholder="Explain why this URL should be re-labeled for the next XGBoost/CharCNN retraining run..."
                className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] p-2.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00D1FF] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busyAction === "feedback"}
                className="rounded-lg bg-[#F59E0B] px-3.5 py-1.5 text-xs font-semibold text-[#0B0F17] hover:bg-[#FBBF24] disabled:opacity-50"
              >
                {busyAction === "feedback"
                  ? "Submitting..."
                  : "Submit Feedback Report"}
              </button>
            </form>
          )}

          {/* LAYER 6: ML Classifier Ensemble & SHAP Waterfall */}
          <section className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#00D1FF]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
                  Layer 6 · ML Ensemble &amp; SHAP Feature Attributions
                </h3>
              </div>
              <span className="font-mono text-[11px] text-[#64748B]">
                {p.layer6_ml.modelVersion}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-[#1F2937] bg-[#0B0F17] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#64748B]">
                  XGBoost Tabular
                </div>
                <div className="mt-1 font-mono text-base font-bold text-[#F8FAFC] tabular-nums">
                  {p.layer6_ml.xgboostScore}
                  <span className="text-xs font-normal text-[#64748B]">
                    /100
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-[#1F2937] bg-[#0B0F17] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#64748B]">
                  CharCNN Raw URL
                </div>
                <div className="mt-1 font-mono text-base font-bold text-[#F8FAFC] tabular-nums">
                  {p.layer6_ml.charCnnScore}
                  <span className="text-xs font-normal text-[#64748B]">
                    /100
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-[#1F2937] bg-[#0B0F17] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#64748B]">
                  Ensemble Confidence
                </div>
                <div className="mt-1 font-mono text-base font-bold text-[#00D1FF] tabular-nums">
                  {Math.round(p.layer6_ml.confidence * 100)}%
                </div>
              </div>
            </div>

            {/* SHAP Waterfall Bars */}
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>Top Contributing Features (SHAP Impact)</span>
                <span className="font-mono">
                  <span className="text-[#10B981]">← Safer</span> |{" "}
                  <span className="text-[#EF4444]">Riskier →</span>
                </span>
              </div>
              {p.layer6_ml.shapFeatures.map((feat, idx) => {
                const isRisk = feat.impact >= 0;
                const pct = Math.min(
                  100,
                  Math.round((Math.abs(feat.impact) / maxAbsShap) * 100)
                );
                return (
                  <div key={`${feat.feature}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="truncate font-medium text-[#CBD5E1]">
                          {feat.displayName}
                        </span>
                        <span className="shrink-0 rounded bg-[#1A2234] px-1.5 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                          {feat.value}
                        </span>
                      </div>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          isRisk ? "text-[#F87171]" : "text-[#34D399]"
                        }`}
                      >
                        {isRisk ? "+" : ""}
                        {feat.impact.toFixed(2)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 h-2 items-center">
                      {/* Left (negative = safer) */}
                      <div className="flex justify-end h-full bg-[#0B0F17] rounded-l overflow-hidden">
                        {!isRisk && (
                          <div
                            className="h-full bg-[#10B981] rounded-l"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                      </div>
                      {/* Right (positive = riskier) */}
                      <div className="flex justify-start h-full bg-[#0B0F17] rounded-r overflow-hidden">
                        {isRisk && (
                          <div
                            className="h-full bg-[#EF4444] rounded-r"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* LAYER 5: Sandboxed Headless Browser Analysis (Playwright Docker) */}
          <section className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Monitor className="h-4 w-4 text-[#00D1FF]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
                  Layer 5 · Sandboxed Headless Browser (Playwright Docker)
                </h3>
              </div>
              <span
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  p.layer5_sandbox.executed
                    ? "bg-[#00D1FF]/12 text-[#00D1FF]"
                    : "bg-[#1A2234] text-[#94A3B8]"
                }`}
              >
                {p.layer5_sandbox.executed
                  ? `EXECUTED · ${p.layer5_sandbox.sandboxDurationMs}ms`
                  : "COST-AWARE FAST PATH"}
              </span>
            </div>

            {p.layer5_sandbox.skippedReason && (
              <p className="mt-2 rounded-lg border border-[#1F2937] bg-[#0B0F17] px-3 py-2 text-xs text-[#94A3B8]">
                {p.layer5_sandbox.skippedReason}
              </p>
            )}

            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
              {p.layer5_sandbox.screenshotUrl && (
                <div className="overflow-hidden rounded-lg border border-[#2A3449] bg-[#0B0F17]">
                  <div className="flex items-center justify-between border-b border-[#1F2937] bg-[#1A2234] px-3 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#EF4444]/80" />
                      <span className="h-2 w-2 rounded-full bg-[#F59E0B]/80" />
                      <span className="h-2 w-2 rounded-full bg-[#10B981]/80" />
                    </div>
                    <span className="truncate font-mono text-[10px] text-[#94A3B8] max-w-[180px]">
                      {p.layer5_sandbox.pageTitle}
                    </span>
                  </div>
                  <img
                    src={p.layer5_sandbox.screenshotUrl}
                    alt="Playwright isolated sandbox browser capture"
                    className="h-44 w-full object-cover object-top"
                  />
                </div>
              )}

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-[#1F2937] bg-[#0B0F17] px-3 py-2">
                  <span className="text-[#94A3B8]">Password Input Form</span>
                  <span
                    className={`font-mono font-semibold ${
                      p.layer5_sandbox.hasPasswordForm
                        ? "text-[#F87171]"
                        : "text-[#34D399]"
                    }`}
                  >
                    {p.layer5_sandbox.hasPasswordForm ? "DETECTED" : "None"}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[#1F2937] bg-[#0B0F17] px-3 py-2">
                  <span className="text-[#94A3B8]">Hidden Iframes</span>
                  <span
                    className={`font-mono font-semibold ${
                      p.layer5_sandbox.hiddenIframesCount > 0
                        ? "text-[#FBBF24]"
                        : "text-[#34D399]"
                    }`}
                  >
                    {p.layer5_sandbox.hiddenIframesCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[#1F2937] bg-[#0B0F17] px-3 py-2">
                  <span className="text-[#94A3B8]">Obfuscated JS Payload</span>
                  <span
                    className={`font-mono font-semibold ${
                      p.layer5_sandbox.obfuscatedJsDetected
                        ? "text-[#F87171]"
                        : "text-[#34D399]"
                    }`}
                  >
                    {p.layer5_sandbox.obfuscatedJsDetected ? "FLAGGED" : "Clean"}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[#1F2937] bg-[#0B0F17] px-3 py-2">
                  <span className="text-[#94A3B8]">Auto-Download Attempt</span>
                  <span
                    className={`font-mono font-semibold ${
                      p.layer5_sandbox.autoDownloadDetected
                        ? "text-[#F87171]"
                        : "text-[#34D399]"
                    }`}
                  >
                    {p.layer5_sandbox.autoDownloadDetected ? "BLOCKED" : "None"}
                  </span>
                </div>
                {p.layer5_sandbox.brandImpersonation && (
                  <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-[11px] text-[#FCA5A5]">
                    <span className="font-semibold">Brand Impersonation: </span>
                    {p.layer5_sandbox.brandImpersonation}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* LAYER 1: Extraction, De-obfuscation, Homograph & Redirect Chain */}
          <section className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#00D1FF]" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
                Layer 1 · Extraction, De-obfuscation &amp; Redirect Chain
              </h3>
            </div>
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-lg border border-[#1F2937] bg-[#0B0F17] p-2.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#64748B]">
                    Raw Extracted Input
                  </span>
                  <p className="mt-1 break-all font-mono text-[#CBD5E1]">
                    {p.layer1_extraction.rawUrl}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1F2937] bg-[#0B0F17] p-2.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#64748B]">
                    Homograph / Obfuscation
                  </span>
                  <p className="mt-1 font-mono text-[#CBD5E1]">
                    {p.layer1_extraction.homographDetected
                      ? `IDN Homograph (${p.layer1_extraction.punycodeHost ?? "Unicode"})`
                      : p.layer1_extraction.obfuscationDetected
                      ? p.layer1_extraction.obfuscationTypes.join(", ")
                      : "None detected"}
                  </p>
                </div>
              </div>

              {p.layer1_extraction.ssrfBlocked && (
                <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
                  <span className="font-semibold">SSRF Guard Triggered: </span>
                  {p.layer1_extraction.ssrfReason}
                </div>
              )}

              <div className="rounded-lg border border-[#1F2937] bg-[#0B0F17] p-3">
                <span className="text-[10px] uppercase tracking-wider text-[#64748B]">
                  Redirect Chain ({p.layer1_extraction.redirectChain.length}{" "}
                  {p.layer1_extraction.redirectChain.length === 1
                    ? "hop"
                    : "hops"}
                  )
                </span>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {p.layer1_extraction.redirectChain.map((hop, i) => (
                    <React.Fragment key={i}>
                      <span className="break-all rounded border border-[#2A3449] bg-[#121826] px-2 py-1 font-mono text-[11px] text-[#E2E8F0]">
                        {hop}
                      </span>
                      {i < p.layer1_extraction.redirectChain.length - 1 && (
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#00D1FF]" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* LAYER 2 & LAYER 4 Side-by-Side */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Layer 2: Lexical */}
            <section className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#00D1FF]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
                  Layer 2 · Lexical Features
                </h3>
              </div>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#94A3B8]">Lexical Risk Score</dt>
                  <dd className="font-mono font-semibold text-[#F8FAFC]">
                    {p.layer2_lexical.lexicalScore}/100
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#94A3B8]">Shannon Entropy</dt>
                  <dd className="font-mono text-[#CBD5E1]">
                    {p.layer2_lexical.entropy} bits
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#94A3B8]">URL Length / Digit Ratio</dt>
                  <dd className="font-mono text-[#CBD5E1]">
                    {p.layer2_lexical.urlLength} chars ·{" "}
                    {Math.round(p.layer2_lexical.digitRatio * 100)}%
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#94A3B8]">Subdomains / Special Chars</dt>
                  <dd className="font-mono text-[#CBD5E1]">
                    {p.layer2_lexical.subdomainCount} /{" "}
                    {p.layer2_lexical.specialCharCount}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#94A3B8]">Brand Typosquat</dt>
                  <dd
                    className={`font-mono ${
                      p.layer2_lexical.typosquattingTarget
                        ? "text-[#F87171] font-semibold"
                        : "text-[#34D399]"
                    }`}
                  >
                    {p.layer2_lexical.typosquattingTarget
                      ? `${p.layer2_lexical.typosquattingTarget} (d=${p.layer2_lexical.editDistance})`
                      : "None"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#94A3B8]">Risky TLD / IP Host</dt>
                  <dd className="font-mono text-[#CBD5E1]">
                    {p.layer2_lexical.suspiciousTld ?? "Clean"} ·{" "}
                    {p.layer2_lexical.isIpHost ? "IP Host!" : "Domain"}
                  </dd>
                </div>
                {p.layer2_lexical.suspiciousKeywords.length > 0 && (
                  <div className="pt-1">
                    <dt className="text-[#94A3B8] mb-1">Suspicious Keywords</dt>
                    <dd className="flex flex-wrap gap-1">
                      {p.layer2_lexical.suspiciousKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#FBBF24]"
                        >
                          {kw}
                        </span>
                      ))}
                    </dd>
                  </div>
                )}
              </dl>
            </section>

            {/* Layer 4: Host & Domain */}
            <section className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-[#00D1FF]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
                  Layer 4 · Host, RDAP &amp; TLS
                </h3>
              </div>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#94A3B8]">Domain Age (RDAP)</dt>
                  <dd
                    className={`font-mono font-semibold ${
                      p.layer4_hostDomain.domainAgeDays <= 14
                        ? "text-[#F87171]"
                        : "text-[#34D399]"
                    }`}
                  >
                    {p.layer4_hostDomain.domainAgeDays} days (
                    {p.layer4_hostDomain.createdDate})
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#94A3B8]">Resolved IP</dt>
                  <dd className="font-mono text-[#CBD5E1]">
                    {p.layer4_hostDomain.ipAddress}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#94A3B8] shrink-0">ASN / Hosting</dt>
                  <dd className="truncate font-mono text-[#CBD5E1]">
                    {p.layer4_hostDomain.asn}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#94A3B8] shrink-0">TLS Issuer</dt>
                  <dd className="truncate font-mono text-[#CBD5E1]">
                    {p.layer4_hostDomain.sslIssuer}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#94A3B8]">Cert Age</dt>
                  <dd className="font-mono text-[#CBD5E1]">
                    {p.layer4_hostDomain.sslAgeDays} days
                  </dd>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <dt className="text-[#94A3B8]">DNS Auth</dt>
                  <dd className="flex gap-1 font-mono text-[10px]">
                    <span
                      className={`rounded px-1.5 py-0.5 ${
                        p.layer4_hostDomain.dnsRecords.hasMx
                          ? "bg-[#10B981]/15 text-[#34D399]"
                          : "bg-[#1A2234] text-[#64748B]"
                      }`}
                    >
                      MX
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 ${
                        p.layer4_hostDomain.dnsRecords.hasSpf
                          ? "bg-[#10B981]/15 text-[#34D399]"
                          : "bg-[#1A2234] text-[#64748B]"
                      }`}
                    >
                      SPF
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 ${
                        p.layer4_hostDomain.dnsRecords.hasDmarc
                          ? "bg-[#10B981]/15 text-[#34D399]"
                          : "bg-[#1A2234] text-[#64748B]"
                      }`}
                    >
                      DMARC
                    </span>
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* LAYER 3: Threat Intelligence Matrix */}
          <section className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#00D1FF]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
                  Layer 3 · Threat Intelligence Feeds
                </h3>
              </div>
              <span className="font-mono text-xs text-[#94A3B8]">
                {p.layer3_threatIntel.flaggedCount} /{" "}
                {p.layer3_threatIntel.totalEngines} Flagged
              </span>
            </div>

            {p.layer3_threatIntel.policyOverride && (
              <div
                className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                  p.layer3_threatIntel.policyOverride.ruleType === "allow"
                    ? "border-[#10B981]/30 bg-[#10B981]/10 text-[#34D399]"
                    : "border-[#EF4444]/30 bg-[#EF4444]/10 text-[#FCA5A5]"
                }`}
              >
                <span className="font-semibold uppercase">
                  Policy {p.layer3_threatIntel.policyOverride.ruleType}list
                  Override:
                </span>{" "}
                Matched <code className="font-mono">{p.layer3_threatIntel.policyOverride.pattern}</code> —{" "}
                {p.layer3_threatIntel.policyOverride.reason}
              </div>
            )}

            <div className="mt-3 divide-y divide-[#1F2937] rounded-lg border border-[#1F2937] bg-[#0B0F17]">
              {p.layer3_threatIntel.engines.map((eng) => (
                <div
                  key={eng.engine}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    {eng.status === "malicious" ? (
                      <ShieldX className="h-3.5 w-3.5 text-[#EF4444]" />
                    ) : eng.status === "suspicious" ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B]" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                    )}
                    <span className="font-medium text-[#F8FAFC]">
                      {eng.engine}
                    </span>
                    {eng.cached && (
                      <span className="rounded bg-[#1A2234] px-1.5 py-0.5 font-mono text-[9px] text-[#64748B]">
                        CACHED
                      </span>
                    )}
                  </div>
                  <span
                    className={`font-mono text-[11px] ${
                      eng.status === "malicious"
                        ? "text-[#F87171]"
                        : eng.status === "suspicious"
                        ? "text-[#FBBF24]"
                        : "text-[#94A3B8]"
                    }`}
                  >
                    {eng.detail}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* LAYER 7: Message-Level Scam NLP */}
          <section className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquareWarning className="h-4 w-4 text-[#00D1FF]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
                  Layer 7 · Message-Level Scam NLP
                </h3>
              </div>
              <span className="font-mono text-xs text-[#94A3B8]">
                Scam Prob:{" "}
                <strong
                  className={
                    p.layer7_messageNlp.scamProbability >= 0.4
                      ? "text-[#F87171]"
                      : "text-[#34D399]"
                  }
                >
                  {Math.round(p.layer7_messageNlp.scamProbability * 100)}%
                </strong>
              </span>
            </div>
            {p.layer7_messageNlp.detectedTriggers.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.layer7_messageNlp.detectedTriggers.map((trig) => (
                  <span
                    key={trig}
                    className="rounded-md border border-[#EF4444]/30 bg-[#EF4444]/10 px-2 py-1 text-xs text-[#FCA5A5]"
                  >
                    {trig}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#64748B]">
                No high-urgency social engineering lures detected in surrounding
                message context.
              </p>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
