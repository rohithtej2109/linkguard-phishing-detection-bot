"use client";

import React, { useState } from "react";
import {
  Terminal,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Zap,
  ArrowUpRight,
  Radar,
  Loader2,
  Sparkles,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import type {
  OverviewResponse,
  ScanRecord,
  NavTab,
} from "@/types/linkguard";
import {
  VerdictBadge,
  RiskScorePill,
  PlatformBadge,
  ActionBadge,
  formatRelativeTime,
} from "@/components/shared/VerdictBadge";

const QUICK_PAYLOADS = [
  {
    label: "PayPal Homograph",
    url: "hxxp://p\u0430ypal-verify[.]tk/account/login?session=409a",
    tone: "danger",
  },
  {
    label: "MetaMask Drainer",
    url: "https://metamask-airdrop-claim.xyz/connect-wallet?ref=tg",
    tone: "danger",
  },
  {
    label: "Bit.ly Redirect Chain",
    url: "https://bit.ly/paypal-sec-942",
    tone: "warn",
  },
  {
    label: "SSRF 169.254 Probe",
    url: "http://169.254.169.254/latest/meta-data/iam/security-credentials/",
    tone: "danger",
  },
  {
    label: "Benign Deep Path",
    url: "https://github.com/vercel/next.js/blob/canary/packages/next/src/server/app-render.tsx",
    tone: "safe",
  },
];

interface OverviewViewProps {
  data: OverviewResponse | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onRunScan: (url: string, bypassCache: boolean) => Promise<ScanRecord | null>;
  onSelectScan: (scan: ScanRecord) => void;
  onNavigate: (tab: NavTab) => void;
  scanInputRef?: React.RefObject<HTMLInputElement | null>;
}

export function OverviewView({
  data,
  loading,
  onRefresh,
  onRunScan,
  onSelectScan,
  onNavigate,
  scanInputRef,
}: OverviewViewProps) {
  const [urlInput, setUrlInput] = useState("");
  const [bypassCache, setBypassCache] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [latestScan, setLatestScan] = useState<ScanRecord | null>(null);
  const [hoveredBucket, setHoveredBucket] = useState<number | null>(null);

  async function handleScanSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!urlInput.trim() || scanning) return;
    setScanning(true);
    try {
      const result = await onRunScan(urlInput.trim(), bypassCache);
      if (result) {
        setLatestScan(result);
      }
    } finally {
      setScanning(false);
    }
  }

  async function runPreset(url: string) {
    setUrlInput(url);
    setScanning(true);
    try {
      const result = await onRunScan(url, bypassCache);
      if (result) {
        setLatestScan(result);
      }
    } finally {
      setScanning(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-2xl border border-[#1F2937] bg-[#121826]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-[#1F2937] bg-[#121826]"
            />
          ))}
        </div>
        <div className="h-72 rounded-xl border border-[#1F2937] bg-[#121826]" />
      </div>
    );
  }

  const kpis = data?.kpis;
  const timeline = data?.timeline ?? [];
  const maxTotal = Math.max(
    1,
    ...timeline.map((b) => b.safe + b.suspicious + b.malicious)
  );

  return (
    <div className="space-y-6">
      {/* Hero Quick Live Scanner (/scan <url>) */}
      <section className="relative overflow-hidden rounded-2xl border border-[#00D1FF]/25 bg-[radial-gradient(ellipse_at_top_right,rgba(0,209,255,0.10),transparent_55%),#121826] p-5 sm:p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00D1FF]">
              <Terminal className="h-4 w-4" />
              Interactive 7-Layer Link Scanner · /scan Command Engine
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Paste any URL, obfuscated link (<code className="font-mono text-[#CBD5E1]">hxxp://</code>,{" "}
              <code className="font-mono text-[#CBD5E1]">[.]</code>), Cyrillic homograph, shortener, or SSRF payload.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("simulator")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#00D1FF]/35 bg-[#00D1FF]/10 px-3 py-1.5 text-xs font-semibold text-[#00D1FF] hover:bg-[#00D1FF]/20 transition"
            >
              Try Live Bot Chat Demo
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleScanSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3.5 top-3 font-mono text-xs font-semibold text-[#00D1FF]">
              /scan
            </span>
            <input
              ref={scanInputRef}
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="hxxp://pаypal-verify[.]tk/account/login or https://bit.ly/..."
              className="w-full rounded-xl border border-[#2A3449] bg-[#0B0F17] py-2.5 pl-16 pr-4 font-mono text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00D1FF] focus:outline-none focus:ring-1 focus:ring-[#00D1FF]/40"
            />
          </div>
          <button
            type="submit"
            disabled={scanning || !urlInput.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00D1FF] px-5 py-2.5 text-sm font-semibold text-[#0B0F17] transition hover:bg-[#38BDF8] disabled:opacity-50 shrink-0"
          >
            {scanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing 7 Layers...
              </>
            ) : (
              <>
                <Radar className="h-4 w-4" />
                Analyze Link
              </>
            )}
          </button>
        </form>

        {/* Quick Test Payloads & Cache Bypass Toggle */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[#64748B] mr-1">
              Test payloads:
            </span>
            {QUICK_PAYLOADS.map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={scanning}
                onClick={() => runPreset(p.url)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-50 ${
                  p.tone === "danger"
                    ? "border-[#EF4444]/25 bg-[#EF4444]/8 text-[#FCA5A5] hover:bg-[#EF4444]/18"
                    : p.tone === "warn"
                    ? "border-[#F59E0B]/25 bg-[#F59E0B]/8 text-[#FCD34D] hover:bg-[#F59E0B]/18"
                    : "border-[#10B981]/25 bg-[#10B981]/8 text-[#6EE7B7] hover:bg-[#10B981]/18"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#94A3B8]">
            <input
              type="checkbox"
              checked={bypassCache}
              onChange={(e) => setBypassCache(e.target.checked)}
              className="rounded border-[#2A3449] bg-[#0B0F17] accent-[#00D1FF]"
            />
            Cold scan (bypass cache)
          </label>
        </div>

        {/* Immediate Inline Result Preview */}
        {latestScan && (
          <div className="mt-4 rounded-xl border border-[#2A3449] bg-[#0B0F17]/90 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <VerdictBadge verdict={latestScan.verdict} size="sm" />
                  <RiskScorePill score={latestScan.riskScore} />
                  <span className="rounded bg-[#1A2234] px-2 py-0.5 font-mono text-[11px] text-[#94A3B8]">
                    {latestScan.latencyMs}ms{" "}
                    {latestScan.cacheHit ? "· REDIS CACHE HIT" : "· LIVE PIPELINE"}
                  </span>
                  {latestScan.ssrfBlocked && (
                    <span className="rounded bg-[#EF4444]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F87171]">
                      SSRF BLOCKED
                    </span>
                  )}
                </div>
                <p className="truncate font-mono text-xs text-[#CBD5E1]">
                  {latestScan.normalizedUrl}
                </p>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-[#00D1FF]" />
                  {latestScan.explanation}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectScan(latestScan)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#00D1FF]/40 bg-[#00D1FF]/10 px-3 py-2 text-xs font-semibold text-[#00D1FF] hover:bg-[#00D1FF]/20 shrink-0"
              >
                Inspect 7-Layer Forensics
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Total Links Scanned
            </span>
            <Activity className="h-4 w-4 text-[#00D1FF]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">
              {(kpis?.totalLinksScanned ?? 0).toLocaleString()}
            </span>
            <span className="text-xs font-medium text-[#10B981]">
              {kpis?.connectedGroupsCount ?? 0} active bots
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#64748B]">
            Across Telegram, Discord &amp; Slack channels
          </p>
        </div>

        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Threats Blocked
            </span>
            <ShieldAlert className="h-4 w-4 text-[#EF4444]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">
              {(kpis?.totalThreatsBlocked ?? 0).toLocaleString()}
            </span>
            <span className="text-xs font-mono text-[#F87171]">
              {kpis?.ssrfBlockedCount ?? 0} SSRF stopped
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#64748B]">
            {kpis?.activeCampaignsCount ?? 0} active phishing kits tracked
          </p>
        </div>

        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Precision @ &lt;0.5% FPR
            </span>
            <ShieldCheck className="h-4 w-4 text-[#10B981]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">
              {((kpis?.precisionAtLowFpr ?? 0.974) * 100).toFixed(1)}%
            </span>
            <span className="rounded bg-[#10B981]/12 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#34D399]">
              FPR {((kpis?.falsePositiveRate ?? 0.0028) * 100).toFixed(2)}%
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#64748B]">
            Time + domain-split evaluation · {kpis?.pendingFeedbackCount ?? 0} pending reviews
          </p>
        </div>

        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Median Latency &amp; Cache
            </span>
            <Zap className="h-4 w-4 text-[#38BDF8]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">
              {kpis?.medianLatencyMs ?? 176}ms
            </span>
            <span className="font-mono text-xs text-[#38BDF8]">
              {kpis?.totalCacheHits ?? 0} cache hits
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#64748B]">
            {kpis?.cacheEntryCount ?? 0} cached URLs · ~16ms warm response
          </p>
        </div>
      </section>

      {/* Main Analytics Split: 12-Hour Threat Volume Chart + Active Campaigns */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 12-Hour Threat Volume Chart */}
        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                12-Hour Detection Telemetry
              </h3>
              <p className="text-xs text-[#64748B]">
                Stacked volume of Safe, Suspicious, and Malicious link verdicts
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]/75" />
                Safe
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#F59E0B]" />
                Suspicious
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#EF4444]" />
                Malicious
              </span>
            </div>
          </div>

          <div className="mt-6 h-52 flex items-end gap-2 sm:gap-3 pt-4">
            {timeline.map((bucket, idx) => {
              const total = bucket.safe + bucket.suspicious + bucket.malicious;
              const safeH = Math.round((bucket.safe / maxTotal) * 100);
              const suspH = Math.round((bucket.suspicious / maxTotal) * 100);
              const malH = Math.round((bucket.malicious / maxTotal) * 100);
              const isHovered = hoveredBucket === idx;

              return (
                <div
                  key={bucket.label}
                  onMouseEnter={() => setHoveredBucket(idx)}
                  onMouseLeave={() => setHoveredBucket(null)}
                  className="relative flex flex-1 flex-col items-center h-full justify-end group"
                >
                  {isHovered && (
                    <div className="pointer-events-none absolute -top-14 z-20 w-36 rounded-lg border border-[#2A3449] bg-[#0B0F17] p-2 text-[11px] shadow-xl">
                      <div className="font-mono font-semibold text-[#F8FAFC]">
                        {bucket.label} ({total} links)
                      </div>
                      <div className="mt-1 flex justify-between text-[#34D399]">
                        <span>Safe</span>
                        <span className="font-mono">{bucket.safe}</span>
                      </div>
                      <div className="flex justify-between text-[#FBBF24]">
                        <span>Suspicious</span>
                        <span className="font-mono">{bucket.suspicious}</span>
                      </div>
                      <div className="flex justify-between text-[#F87171]">
                        <span>Malicious</span>
                        <span className="font-mono">{bucket.malicious}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex w-full max-w-[34px] flex-col-reverse overflow-hidden rounded-t-md bg-[#1A2234]/60 h-44 justify-start transition-all group-hover:brightness-125">
                    <div
                      className="w-full bg-[#10B981]/70 transition-all"
                      style={{ height: `${safeH}%` }}
                    />
                    <div
                      className="w-full bg-[#F59E0B] transition-all"
                      style={{ height: `${suspH}%` }}
                    />
                    <div
                      className="w-full bg-[#EF4444] transition-all"
                      style={{ height: `${malH}%` }}
                    />
                  </div>
                  <span className="mt-2 font-mono text-[10px] text-[#64748B]">
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Active Phishing Campaigns */}
        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-5 flex flex-col">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                Clustered Campaigns
              </h3>
              <p className="text-xs text-[#64748B]">
                Grouped by kit signature, IP &amp; TLS cert
              </p>
            </div>
            <button
              onClick={() => onNavigate("campaigns")}
              className="text-xs font-medium text-[#00D1FF] hover:underline"
            >
              View all
            </button>
          </div>

          <div className="mt-4 space-y-3 flex-1">
            {(data?.activeCampaigns ?? []).map((camp) => (
              <div
                key={camp.id}
                onClick={() => onNavigate("campaigns")}
                className="cursor-pointer rounded-lg border border-[#1F2937] bg-[#0B0F17] p-3 transition hover:border-[#2A3449]"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-[#F8FAFC] leading-snug">
                    {camp.name}
                  </p>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                      camp.status === "active"
                        ? "bg-[#EF4444]/15 text-[#F87171]"
                        : camp.status === "monitoring"
                        ? "bg-[#F59E0B]/15 text-[#FBBF24]"
                        : "bg-[#10B981]/15 text-[#34D399]"
                    }`}
                  >
                    {camp.status}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#64748B]">
                  <span className="text-[#CBD5E1]">{camp.targetedBrand}</span>
                  <span>·</span>
                  <span>{camp.sharedIp}</span>
                  <span>·</span>
                  <span className="text-[#00D1FF]">
                    {camp.linkedScanCount} URLs
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Live Scans Table */}
      <section className="rounded-xl border border-[#1F2937] bg-[#121826] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2937] px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Recent Live Scans
            </h3>
            <p className="text-xs text-[#64748B]">
              Click any scan row to inspect SHAP waterfall attributions, sandbox screenshot &amp; 7-layer forensics
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3449] bg-[#1A2234] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              onClick={() => onNavigate("scans")}
              className="inline-flex items-center gap-1 rounded-lg border border-[#00D1FF]/30 bg-[#00D1FF]/10 px-3 py-1.5 text-xs font-semibold text-[#00D1FF] hover:bg-[#00D1FF]/20"
            >
              Full Feed
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1F2937] bg-[#1A2234]/60 text-[11px] uppercase tracking-wider text-[#94A3B8]">
              <tr>
                <th className="px-5 py-3 font-medium">Verdict</th>
                <th className="px-4 py-3 font-medium">URL / Domain</th>
                <th className="px-4 py-3 font-medium">Risk</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Latency</th>
                <th className="px-5 py-3 font-medium text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]">
              {(data?.recentScans ?? []).map((scan) => (
                <tr
                  key={scan.id}
                  onClick={() => onSelectScan(scan)}
                  className="cursor-pointer transition hover:bg-[#1A2234]/50"
                >
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <VerdictBadge verdict={scan.verdict} />
                  </td>
                  <td className="px-4 py-3.5 max-w-xs">
                    <p className="truncate font-mono text-xs font-medium text-[#F8FAFC]">
                      {scan.domain}
                    </p>
                    <p className="truncate text-[11px] text-[#64748B] mt-0.5">
                      {scan.explanation}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <RiskScorePill score={scan.riskScore} />
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex flex-col gap-0.5">
                      <PlatformBadge
                        platform={scan.groupPlatform ?? scan.source}
                      />
                      {scan.groupName && (
                        <span className="text-[10px] text-[#64748B] truncate max-w-[130px]">
                          {scan.groupName}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <ActionBadge action={scan.actionTaken} />
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[11px] tabular-nums">
                    <span
                      className={
                        scan.cacheHit ? "text-[#00D1FF]" : "text-[#94A3B8]"
                      }
                    >
                      {scan.latencyMs}ms
                    </span>
                    {scan.cacheHit && (
                      <span className="ml-1.5 rounded bg-[#00D1FF]/12 px-1 py-0.5 text-[9px] text-[#00D1FF]">
                        CACHE
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-right font-mono text-[11px] text-[#64748B]">
                    {formatRelativeTime(scan.createdAt)}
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
