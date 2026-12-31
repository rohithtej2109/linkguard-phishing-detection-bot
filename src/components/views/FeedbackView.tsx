"use client";

import React, { useMemo, useState } from "react";
import {
  Flag,
  CheckCircle2,
  XCircle,
  Cpu,
  Trash2,
  Plus,
  ExternalLink,
  X,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import type { FeedbackRecord, ScanRecord } from "@/types/linkguard";
import { VerdictBadge, formatRelativeTime } from "@/components/shared/VerdictBadge";

interface FeedbackViewProps {
  reports: FeedbackRecord[];
  scans: ScanRecord[];
  onCreateFeedback: (payload: {
    scanId: number;
    reportType: "false_positive" | "false_negative";
    expectedVerdict: "safe" | "suspicious" | "malicious";
    notes: string;
  }) => Promise<void>;
  onReviewFeedback: (
    id: number,
    status: "approved" | "rejected" | "queued_for_retrain",
    createPolicyRule?: boolean
  ) => Promise<void>;
  onDeleteFeedback: (id: number) => Promise<void>;
  onInspectScanId: (scanId: number) => Promise<void>;
}

export function FeedbackView({
  reports,
  scans,
  onCreateFeedback,
  onReviewFeedback,
  onDeleteFeedback,
  onInspectScanId,
}: FeedbackViewProps) {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [scanId, setScanId] = useState<number>(scans[0]?.id ?? 0);
  const [reportType, setReportType] = useState<
    "false_positive" | "false_negative"
  >("false_positive");
  const [expectedVerdict, setExpectedVerdict] = useState<
    "safe" | "suspicious" | "malicious"
  >("safe");
  const [notes, setNotes] = useState("");

  const filtered = useMemo(() => {
    return reports.filter((r) =>
      statusFilter === "all" ? true : r.status === statusFilter
    );
  }, [reports, statusFilter]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const chosenId = scanId || scans[0]?.id;
    if (!chosenId || notes.trim().length < 5 || saving) return;
    setSaving(true);
    try {
      await onCreateFeedback({
        scanId: chosenId,
        reportType,
        expectedVerdict,
        notes: notes.trim(),
      });
      setNotes("");
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1F2937] bg-[#121826] p-5">
        <div>
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Feedback Loop · False Positives &amp; Retraining Queue
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            False positives hurt more than raw accuracy — a bot that deletes legitimate links gets removed from groups. Triage reports, sync policies, and queue ground-truth labels for XGBoost retraining.
          </p>
        </div>
        <button
          onClick={() => {
            setScanId(scans[0]?.id ?? 0);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#00D1FF] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#38BDF8]"
        >
          <Plus className="h-4 w-4" />
          Log Misclassification
        </button>
      </div>

      {/* Status Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: `All (${reports.length})` },
          {
            key: "pending",
            label: `Pending (${reports.filter((r) => r.status === "pending").length})`,
          },
          {
            key: "queued_for_retrain",
            label: `Queued for Retrain (${
              reports.filter((r) => r.status === "queued_for_retrain").length
            })`,
          },
          {
            key: "approved",
            label: `Approved (${reports.filter((r) => r.status === "approved").length})`,
          },
          {
            key: "rejected",
            label: `Rejected (${reports.filter((r) => r.status === "rejected").length})`,
          },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setStatusFilter(item.key)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              statusFilter === item.key
                ? "border-[#00D1FF]/40 bg-[#00D1FF]/12 text-[#00D1FF]"
                : "border-[#1F2937] bg-[#121826] text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Reports List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-12 text-center">
          <Flag className="mx-auto h-9 w-9 text-[#64748B]" />
          <h3 className="mt-3 text-sm font-semibold text-[#F8FAFC]">
            Queue is clear
          </h3>
          <p className="mt-1 text-xs text-[#64748B]">
            No feedback reports in this status bucket.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((rep) => (
            <article
              key={rep.id}
              className="rounded-xl border border-[#1F2937] bg-[#121826] p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        rep.reportType === "false_positive"
                          ? "bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30"
                          : "bg-[#EF4444]/15 text-[#F87171] border border-[#EF4444]/30"
                      }`}
                    >
                      {rep.reportType === "false_positive"
                        ? "False Positive"
                        : "False Negative"}
                    </span>
                    <span className="text-xs text-[#64748B]">Model said:</span>
                    <VerdictBadge verdict={rep.scan.verdict} size="xs" />
                    <span className="text-xs text-[#64748B]">→ Expected:</span>
                    <VerdictBadge verdict={rep.expectedVerdict} size="xs" />
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase ${
                        rep.status === "pending"
                          ? "bg-[#38BDF8]/15 text-[#38BDF8]"
                          : rep.status === "queued_for_retrain"
                          ? "bg-[#A855F7]/15 text-[#D8B4FE]"
                          : rep.status === "approved"
                          ? "bg-[#10B981]/15 text-[#34D399]"
                          : "bg-[#64748B]/20 text-[#94A3B8]"
                      }`}
                    >
                      {rep.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  <button
                    onClick={() => onInspectScanId(rep.scanId)}
                    className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#F8FAFC] hover:text-[#00D1FF]"
                  >
                    <span className="truncate max-w-xl">
                      {rep.scan.normalizedUrl}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-[#00D1FF]" />
                  </button>

                  <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                    “{rep.notes}”
                  </p>

                  <p className="mt-2 font-mono text-[11px] text-[#64748B]">
                    Reported by {rep.reportedBy} ·{" "}
                    {formatRelativeTime(rep.createdAt)}
                    {rep.reviewedBy ? ` · Reviewed by ${rep.reviewedBy}` : ""}
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() =>
                      onReviewFeedback(rep.id, "queued_for_retrain", false)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#A855F7]/35 bg-[#A855F7]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#D8B4FE] hover:bg-[#A855F7]/20"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    Queue Retrain
                  </button>
                  <button
                    onClick={() => onReviewFeedback(rep.id, "approved", true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#10B981]/35 bg-[#10B981]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#34D399] hover:bg-[#10B981]/20"
                    title="Approve report and automatically create global Allow/Block policy rule"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Approve + Sync Policy
                  </button>
                  <button
                    onClick={() => onReviewFeedback(rep.id, "rejected", false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#2A3449] bg-[#1A2234] px-2.5 py-1.5 text-[11px] font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                  <button
                    onClick={() => onDeleteFeedback(rep.id)}
                    className="rounded-lg border border-[#2A3449] bg-[#1A2234] p-1.5 text-[#64748B] hover:border-[#EF4444]/40 hover:text-[#F87171]"
                    title="Delete report"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Submit Report Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#2A3449] bg-[#121826] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#F8FAFC]">
                Log Model Misclassification
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-[#64748B] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Select Scanned URL
                </label>
                <select
                  value={scanId}
                  onChange={(e) => setScanId(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                >
                  {scans.map((s) => (
                    <option key={s.id} value={s.id}>
                      #{s.id} [{s.verdict.toUpperCase()} {s.riskScore}] — {s.domain}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Classification Error
                  </label>
                  <select
                    value={reportType}
                    onChange={(e) =>
                      setReportType(
                        e.target.value as "false_positive" | "false_negative"
                      )
                    }
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-xs text-[#F8FAFC]"
                  >
                    <option value="false_positive">False Positive</option>
                    <option value="false_negative">False Negative</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Expected Ground Truth
                  </label>
                  <select
                    value={expectedVerdict}
                    onChange={(e) =>
                      setExpectedVerdict(
                        e.target.value as "safe" | "suspicious" | "malicious"
                      )
                    }
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-xs text-[#F8FAFC]"
                  >
                    <option value="safe">Safe</option>
                    <option value="suspicious">Suspicious</option>
                    <option value="malicious">Malicious</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Analyst Notes
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Provide verification evidence for dataset re-labeling..."
                  className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#2A3449] bg-[#1A2234] px-4 py-2 text-xs text-[#CBD5E1]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#00D1FF] px-4 py-2 text-xs font-semibold text-[#0B0F17]"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
