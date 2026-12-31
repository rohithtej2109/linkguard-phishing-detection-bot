"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Radar,
  Trash2,
  RefreshCw,
  Loader2,
  Zap,
  ShieldAlert,
  Database,
} from "lucide-react";
import type { GroupRecord, ScanRecord } from "@/types/linkguard";
import {
  VerdictBadge,
  RiskScorePill,
  PlatformBadge,
  ActionBadge,
  formatRelativeTime,
} from "@/components/shared/VerdictBadge";

interface ScansViewProps {
  scans: ScanRecord[];
  groups: GroupRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSelectScan: (scan: ScanRecord) => void;
  onRunScan: (url: string, bypassCache: boolean) => Promise<ScanRecord | null>;
  onDeleteScan: (scanId: number) => Promise<void>;
  onFlushCache: () => Promise<void>;
}

export function ScansView({
  scans,
  groups,
  loading,
  onRefresh,
  onSelectScan,
  onRunScan,
  onDeleteScan,
  onFlushCache,
}: ScansViewProps) {
  const [search, setSearch] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [newUrl, setNewUrl] = useState("");
  const [scanning, setScanning] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scans.filter((s) => {
      if (verdictFilter !== "all" && s.verdict !== verdictFilter) return false;
      if (sourceFilter !== "all" && s.source !== sourceFilter) return false;
      if (groupFilter !== "all" && String(s.groupId) !== groupFilter) return false;
      if (q) {
        const hay = `${s.domain} ${s.normalizedUrl} ${s.rawInput} ${s.explanation} ${s.submittedBy}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scans, search, verdictFilter, sourceFilter, groupFilter]);

  async function handleQuickScan(e: React.FormEvent) {
    e.preventDefault();
    if (!newUrl.trim() || scanning) return;
    setScanning(true);
    try {
      const created = await onRunScan(newUrl.trim(), false);
      if (created) {
        setNewUrl("");
        onSelectScan(created);
      }
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header + Quick Scan Bar */}
      <div className="flex flex-col gap-4 rounded-xl border border-[#1F2937] bg-[#121826] p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Live Scan Feed &amp; Forensic History
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            {filtered.length} of {scans.length} scans matching active filters · Click any row for 7-layer inspection
          </p>
        </div>

        <form onSubmit={handleQuickScan} className="flex flex-1 max-w-xl gap-2">
          <input
            type="text"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="/scan https://example.com or obfuscated hxxp://..."
            className="flex-1 rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00D1FF] focus:outline-none"
          />
          <button
            type="submit"
            disabled={scanning || !newUrl.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00D1FF] px-3.5 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#38BDF8] disabled:opacity-50 shrink-0"
          >
            {scanning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Radar className="h-3.5 w-3.5" />
            )}
            Scan Now
          </button>
        </form>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#1F2937] bg-[#121826] p-3.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by domain, URL, user, or explanation..."
            className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] py-2 pl-8 pr-3 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00D1FF] focus:outline-none"
          />
        </div>

        {/* Verdict Segmented Pills */}
        <div className="flex rounded-lg border border-[#2A3449] bg-[#0B0F17] p-0.5 text-xs">
          {["all", "malicious", "suspicious", "safe"].map((v) => (
            <button
              key={v}
              onClick={() => setVerdictFilter(v)}
              className={`rounded-md px-2.5 py-1 capitalize font-medium transition ${
                verdictFilter === v
                  ? "bg-[#1A2234] text-[#F8FAFC]"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="rounded-lg border border-[#2A3449] bg-[#0B0F17] px-2.5 py-2 text-xs text-[#CBD5E1]"
        >
          <option value="all">All Platforms</option>
          <option value="telegram">Telegram</option>
          <option value="discord">Discord</option>
          <option value="slack">Slack</option>
          <option value="manual">Manual /scan</option>
          <option value="api">API</option>
        </select>

        <select
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          className="rounded-lg border border-[#2A3449] bg-[#0B0F17] px-2.5 py-2 text-xs text-[#CBD5E1]"
        >
          <option value="all">All Groups</option>
          {groups.map((g) => (
            <option key={g.id} value={String(g.id)}>
              {g.name}
            </option>
          ))}
        </select>

        <button
          onClick={onFlushCache}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3449] bg-[#1A2234] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#F59E0B]/40 hover:text-[#FBBF24]"
          title="Flush URL Fast Cache to benchmark cold scans"
        >
          <Database className="h-3.5 w-3.5" />
          Flush Cache
        </button>

        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3449] bg-[#1A2234] p-2 text-[#CBD5E1] hover:text-[#F8FAFC]"
          aria-label="Refresh scans"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Scans Table */}
      <div className="rounded-xl border border-[#1F2937] bg-[#121826] overflow-hidden">
        {loading && scans.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#64748B]">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#00D1FF]" />
            <p className="mt-2">Loading scan records...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <ShieldAlert className="mx-auto h-9 w-9 text-[#64748B]" />
            <h3 className="mt-3 text-sm font-semibold text-[#F8FAFC]">
              No matching scans found
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Try clearing your filters or run a live `/scan` above to inspect a URL.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1F2937] bg-[#1A2234]/60 text-[11px] uppercase tracking-wider text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3 font-medium">Verdict</th>
                  <th className="px-4 py-3 font-medium">Normalized URL &amp; Summary</th>
                  <th className="px-4 py-3 font-medium">Risk</th>
                  <th className="px-4 py-3 font-medium">Channel / Source</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Latency</th>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium text-right">Ops</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {filtered.map((scan) => (
                  <tr
                    key={scan.id}
                    onClick={() => onSelectScan(scan)}
                    className="cursor-pointer transition hover:bg-[#1A2234]/50"
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        <VerdictBadge verdict={scan.verdict} />
                        {scan.ssrfBlocked && (
                          <span className="rounded bg-[#EF4444]/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#FCA5A5]">
                            SSRF GUARD
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 max-w-md">
                      <p className="truncate font-mono text-xs font-medium text-[#F8FAFC]">
                        {scan.normalizedUrl}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#94A3B8]">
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
                        <span className="text-[10px] text-[#64748B] truncate max-w-[140px]">
                          {scan.groupName ?? scan.submittedBy}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <ActionBadge action={scan.actionTaken} />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[11px] tabular-nums">
                      <span
                        className={
                          scan.cacheHit
                            ? "inline-flex items-center gap-1 text-[#00D1FF]"
                            : "text-[#94A3B8]"
                        }
                      >
                        {scan.cacheHit && <Zap className="h-3 w-3" />}
                        {scan.latencyMs}ms
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[11px] text-[#64748B]">
                      {formatRelativeTime(scan.createdAt)}
                    </td>
                    <td
                      className="px-4 py-3.5 whitespace-nowrap text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => onDeleteScan(scan.id)}
                        className="rounded-md p-1.5 text-[#64748B] hover:bg-[#EF4444]/15 hover:text-[#F87171]"
                        title="Delete scan record"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
