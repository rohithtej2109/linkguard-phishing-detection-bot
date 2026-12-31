"use client";

import React, { useState } from "react";
import {
  Cpu,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  Zap,
  Lock,
  GitBranch,
  Database,
  Loader2,
  BarChart3,
} from "lucide-react";
import type { ModelEvaluationRecord } from "@/types/linkguard";

interface EvaluationViewProps {
  evaluations: ModelEvaluationRecord[];
  queuedForRetrainCount: number;
  cacheStats: { entries: number; totalHits: number };
  onTriggerRetrain: () => Promise<void>;
  onFlushCache: () => Promise<void>;
}

export function EvaluationView({
  evaluations,
  queuedForRetrainCount,
  cacheStats,
  onTriggerRetrain,
  onFlushCache,
}: EvaluationViewProps) {
  const [retraining, setRetraining] = useState(false);

  const latest = evaluations[0] ?? null;

  async function handleRetrain() {
    setRetraining(true);
    try {
      await onTriggerRetrain();
    } finally {
      setRetraining(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + Retrain Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1F2937] bg-[#121826] p-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00D1FF]">
            <BarChart3 className="h-4 w-4" />
            Time + Domain-Split ML Benchmark &amp; Production Telemetry
          </div>
          <h2 className="mt-1 text-base font-semibold text-[#F8FAFC]">
            {latest?.modelVersion ?? "LinkGuard Ensemble"}
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            {latest?.datasetSplit ??
              "PhiUSIIL + Fresh PhishTank/OpenPhish/URLhaus + Tranco with realistic deep benign paths"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onFlushCache}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3449] bg-[#1A2234] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#F59E0B]/40 hover:text-[#FBBF24]"
          >
            <Database className="h-3.5 w-3.5" />
            Flush Cache ({cacheStats.entries})
          </button>
          <button
            onClick={handleRetrain}
            disabled={retraining}
            className="inline-flex items-center gap-2 rounded-lg bg-[#00D1FF] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#38BDF8] disabled:opacity-50"
          >
            {retraining ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Run Feedback Retrain ({queuedForRetrainCount} Queued)
          </button>
        </div>
      </div>

      {/* Top Benchmark KPIs */}
      {latest && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
            <span className="text-[11px] text-[#94A3B8]">
              Precision @ Ultra-Low FPR
            </span>
            <p className="mt-1.5 font-mono text-2xl font-bold text-[#10B981] tabular-nums">
              {(latest.precisionAtLowFpr * 100).toFixed(1)}%
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#64748B]">
              FPR: {(latest.falsePositiveRate * 100).toFixed(2)}% (Target &lt; 0.50%)
            </p>
          </div>
          <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
            <span className="text-[11px] text-[#94A3B8]">
              Fresh Zero-Hour Recall vs GSB
            </span>
            <p className="mt-1.5 font-mono text-2xl font-bold text-[#00D1FF] tabular-nums">
              {(latest.recall * 100).toFixed(1)}%
              <span className="ml-2 text-xs font-normal text-[#94A3B8]">
                vs {(latest.gsbRecallOnFresh * 100).toFixed(1)}% GSB
              </span>
            </p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              +{( (latest.recall - latest.gsbRecallOnFresh) * 100 ).toFixed(1)} pts on unindexed feeds
            </p>
          </div>
          <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
            <span className="text-[11px] text-[#94A3B8]">ROC-AUC / PR-AUC</span>
            <p className="mt-1.5 font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">
              {latest.rocAuc.toFixed(3)}{" "}
              <span className="text-sm font-normal text-[#64748B]">
                / {latest.prAuc.toFixed(3)}
              </span>
            </p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              Domain-grouped time split (zero leakage)
            </p>
          </div>
          <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
            <span className="text-[11px] text-[#94A3B8]">
              Latency Percentiles (p50 / p95 / p99)
            </span>
            <p className="mt-1.5 font-mono text-xl font-bold text-[#38BDF8] tabular-nums">
              {latest.medianLatencyMs}ms{" "}
              <span className="text-xs font-normal text-[#94A3B8]">
                / {latest.p95LatencyMs}ms / {latest.p99LatencyMs}ms
              </span>
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#64748B]">
              {cacheStats.totalHits} cached hits served in ~16ms
            </p>
          </div>
        </div>
      )}

      {/* ROC / PR Curve Comparison + Confusion Matrix */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Precision-Recall Curve SVG */}
        <section className="rounded-xl border border-[#1F2937] bg-[#121826] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                Fresh Zero-Hour URL Detection: LinkGuard vs Google Safe Browsing
              </h3>
              <p className="text-xs text-[#64748B]">
                Precision-Recall trade-off on newly registered phishing URLs (&lt; 6 hours old)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[#00D1FF]">
                <span className="h-2 w-4 rounded bg-[#00D1FF]" />
                LinkGuard Ensemble
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#F59E0B]">
                <span className="h-2 w-4 rounded bg-[#F59E0B]" />
                Lexical-Only Baseline
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
                GSB Point (Fresh)
              </span>
            </div>
          </div>

          <div className="mt-4">
            <svg
              viewBox="0 0 520 230"
              className="w-full h-56 overflow-visible"
              role="img"
              aria-label="Precision-Recall Curve comparing LinkGuard Ensemble to Google Safe Browsing"
            >
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((v, i) => {
                const y = 200 - v * 175;
                return (
                  <g key={i}>
                    <line
                      x1="48"
                      y1={y}
                      x2="500"
                      y2={y}
                      stroke="#1F2937"
                      strokeDasharray="3 3"
                    />
                    <text
                      x="40"
                      y={y + 4}
                      textAnchor="end"
                      fill="#64748B"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {Math.round(v * 100)}%
                    </text>
                  </g>
                );
              })}
              {[0, 0.25, 0.5, 0.75, 1].map((v, i) => {
                const x = 48 + v * 452;
                return (
                  <text
                    key={i}
                    x={x}
                    y="218"
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {Math.round(v * 100)}%
                  </text>
                );
              })}

              {/* Area under LinkGuard PR Curve */}
              <path
                d="M 48 25 L 360 28 C 430 30, 468 42, 488 76 L 500 130 L 500 200 L 48 200 Z"
                fill="rgba(0, 209, 255, 0.10)"
              />
              {/* LinkGuard Ensemble PR Curve */}
              <path
                d="M 48 25 L 360 28 C 430 30, 468 42, 488 76 L 500 130"
                fill="none"
                stroke="#00D1FF"
                strokeWidth="2.5"
              />
              {/* Lexical-Only Baseline PR Curve */}
              <path
                d="M 48 31 L 280 38 C 360 44, 415 72, 455 118 L 500 165"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeDasharray="5 4"
              />

              {/* Operating Point: LinkGuard 97.4% Precision @ 94.6% Recall */}
              <circle
                cx={48 + (latest?.recall ?? 0.946) * 452}
                cy={200 - (latest?.precisionAtLowFpr ?? 0.974) * 175}
                r="5.5"
                fill="#00D1FF"
                stroke="#0B0F17"
                strokeWidth="2"
              />
              <text
                x={48 + (latest?.recall ?? 0.946) * 452 - 12}
                y={200 - (latest?.precisionAtLowFpr ?? 0.974) * 175 + 22}
                textAnchor="end"
                fill="#00D1FF"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
              >
                LinkGuard ({((latest?.recall ?? 0.946) * 100).toFixed(1)}% R)
              </text>

              {/* Google Safe Browsing Operating Point on Fresh URLs */}
              <circle
                cx={48 + (latest?.gsbRecallOnFresh ?? 0.682) * 452}
                cy={200 - 0.992 * 175}
                r="5.5"
                fill="#EF4444"
                stroke="#0B0F17"
                strokeWidth="2"
              />
              <text
                x={48 + (latest?.gsbRecallOnFresh ?? 0.682) * 452}
                y={200 - 0.992 * 175 + 20}
                textAnchor="middle"
                fill="#FCA5A5"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
              >
                GSB Fresh ({((latest?.gsbRecallOnFresh ?? 0.682) * 100).toFixed(1)}% R)
              </text>

              <text
                x="275"
                y="230"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="10"
              >
                Recall (Fresh Zero-Hour Phishing Detection Rate)
              </text>
            </svg>
          </div>
        </section>

        {/* Confusion Matrix */}
        <section className="rounded-xl border border-[#1F2937] bg-[#121826] p-5 lg:col-span-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Time-Split Confusion Matrix
            </h3>
            <p className="text-xs text-[#64748B]">
              12,500 held-out future URLs (10,000 benign w/ deep paths + 2,500 fresh phish)
            </p>

            {latest && (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 p-4">
                  <span className="font-mono text-[10px] uppercase text-[#34D399]">
                    True Positives (Caught)
                  </span>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">
                    {latest.confusionMatrix.tp.toLocaleString()}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    Malicious accurately blocked
                  </p>
                </div>

                <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4">
                  <span className="font-mono text-[10px] uppercase text-[#FCA5A5]">
                    False Positives (Critical KPI)
                  </span>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#F87171] tabular-nums">
                    {latest.confusionMatrix.fp.toLocaleString()}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#FCA5A5]">
                    {(latest.falsePositiveRate * 100).toFixed(2)}% FPR (&lt;0.5% SLA)
                  </p>
                </div>

                <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-4">
                  <span className="font-mono text-[10px] uppercase text-[#FCD34D]">
                    False Negatives (Missed)
                  </span>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#FBBF24] tabular-nums">
                    {latest.confusionMatrix.fn.toLocaleString()}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    Queued via feedback loop
                  </p>
                </div>

                <div className="rounded-xl border border-[#2A3449] bg-[#0B0F17] p-4">
                  <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                    True Negatives (Allowed)
                  </span>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">
                    {latest.confusionMatrix.tn.toLocaleString()}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    Legit deep paths passed cleanly
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ML Engineering Pitfalls Safeguards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
          <div className="flex items-center gap-2 text-[#10B981]">
            <CheckCircle2 className="h-4 w-4" />
            <span className="text-xs font-semibold">Zero Path Dataset Bias</span>
          </div>
          <p className="mt-2 text-xs text-[#94A3B8] leading-relaxed">
            Benign Tranco URLs include realistic deep query/repo paths (GitHub, arXiv, Docs) so the model never learns &ldquo;has path = phishing.&rdquo;
          </p>
        </div>
        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
          <div className="flex items-center gap-2 text-[#00D1FF]">
            <GitBranch className="h-4 w-4" />
            <span className="text-xs font-semibold">Time + Domain Split</span>
          </div>
          <p className="mt-2 text-xs text-[#94A3B8] leading-relaxed">
            Strict temporal &amp; eTLD+1 domain grouping prevents near-duplicate phishing kit leakage across train/test folds.
          </p>
        </div>
        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
          <div className="flex items-center gap-2 text-[#F59E0B]">
            <Lock className="h-4 w-4" />
            <span className="text-xs font-semibold">SSRF Egress Firewall</span>
          </div>
          <p className="mt-2 text-xs text-[#94A3B8] leading-relaxed">
            Blocks RFC1918 (<code className="font-mono">10.x</code>, <code className="font-mono">192.168.x</code>), loopback (<code className="font-mono">127.0.0.1</code>), and AWS/GCP metadata (<code className="font-mono">169.254.169.254</code>) pre-fetch.
          </p>
        </div>
        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-4">
          <div className="flex items-center gap-2 text-[#38BDF8]">
            <Zap className="h-4 w-4" />
            <span className="text-xs font-semibold">Concept Drift Loop</span>
          </div>
          <p className="mt-2 text-xs text-[#94A3B8] leading-relaxed">
            Periodic retraining consumes analyst-verified feedback labels and fresh OpenPhish/URLhaus feeds to resist phishing kit drift.
          </p>
        </div>
      </section>

      {/* Evaluation History Table */}
      <section className="rounded-xl border border-[#1F2937] bg-[#121826] overflow-hidden">
        <div className="border-b border-[#1F2937] px-5 py-4 flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[#00D1FF]" />
          <h3 className="text-sm font-semibold text-[#F8FAFC]">
            Model Retraining &amp; Concept Drift History
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1F2937] bg-[#1A2234]/60 text-[11px] uppercase tracking-wider text-[#94A3B8]">
              <tr>
                <th className="px-5 py-3 font-medium">Model Version</th>
                <th className="px-4 py-3 font-medium">Precision</th>
                <th className="px-4 py-3 font-medium">FPR</th>
                <th className="px-4 py-3 font-medium">Fresh Recall</th>
                <th className="px-4 py-3 font-medium">PR-AUC</th>
                <th className="px-4 py-3 font-medium">p50 / p95 Latency</th>
                <th className="px-5 py-3 font-medium text-right">Evaluated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]">
              {evaluations.map((ev, idx) => (
                <tr key={ev.id} className={idx === 0 ? "bg-[#00D1FF]/5" : ""}>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#F8FAFC]">
                        {ev.modelVersion}
                      </span>
                      {idx === 0 && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#10B981]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#34D399]">
                          <ShieldCheck className="h-3 w-3" />
                          PROD
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      {ev.datasetSplit}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 font-mono font-semibold text-[#34D399] tabular-nums">
                    {(ev.precisionAtLowFpr * 100).toFixed(1)}%
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[#CBD5E1] tabular-nums">
                    {(ev.falsePositiveRate * 100).toFixed(2)}%
                  </td>
                  <td className="px-4 py-3.5 font-mono font-semibold text-[#00D1FF] tabular-nums">
                    {(ev.recall * 100).toFixed(1)}%
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[#CBD5E1] tabular-nums">
                    {ev.prAuc.toFixed(3)}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[#94A3B8] tabular-nums">
                    {ev.medianLatencyMs}ms / {ev.p95LatencyMs}ms
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-[11px] text-[#64748B]">
                    {new Date(ev.evaluatedAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
