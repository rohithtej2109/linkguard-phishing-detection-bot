"use client";

import React from "react";
import {
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  Send,
  Hash,
  MessageSquare,
  Terminal,
  Globe,
} from "lucide-react";

export function VerdictBadge({
  verdict,
  size = "sm",
}: {
  verdict: string;
  size?: "xs" | "sm" | "md";
}) {
  const styles =
    verdict === "malicious"
      ? "bg-[#EF4444]/12 text-[#F87171] border-[#EF4444]/30"
      : verdict === "suspicious"
      ? "bg-[#F59E0B]/12 text-[#FBBF24] border-[#F59E0B]/30"
      : "bg-[#10B981]/12 text-[#34D399] border-[#10B981]/30";

  const Icon =
    verdict === "malicious"
      ? ShieldX
      : verdict === "suspicious"
      ? ShieldAlert
      : ShieldCheck;

  const sizeClass =
    size === "xs"
      ? "px-1.5 py-0.5 text-[10px] gap-1"
      : size === "md"
      ? "px-3 py-1 text-xs gap-1.5"
      : "px-2 py-0.5 text-[11px] gap-1";

  return (
    <span
      className={`inline-flex items-center rounded-md border font-semibold uppercase tracking-wider ${styles} ${sizeClass}`}
    >
      <Icon className={size === "md" ? "h-3.5 w-3.5" : "h-3 w-3"} />
      {verdict}
    </span>
  );
}

export function RiskScorePill({ score }: { score: number }) {
  const color =
    score >= 75
      ? "text-[#F87171] bg-[#EF4444]/12 border-[#EF4444]/30"
      : score >= 40
      ? "text-[#FBBF24] bg-[#F59E0B]/12 border-[#F59E0B]/30"
      : "text-[#34D399] bg-[#10B981]/12 border-[#10B981]/30";

  const barColor =
    score >= 75 ? "bg-[#EF4444]" : score >= 40 ? "bg-[#F59E0B]" : "bg-[#10B981]";

  return (
    <div className="inline-flex items-center gap-2">
      <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[#1A2234]">
        <div
          className={`h-full rounded-full ${barColor}`}
          style={{ width: `${Math.min(100, Math.max(4, score))}%` }}
        />
      </div>
      <span
        className={`font-mono text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded border ${color}`}
      >
        {score}
      </span>
    </div>
  );
}

export function PlatformBadge({ platform }: { platform: string }) {
  const lower = platform.toLowerCase();
  if (lower === "telegram") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-2 py-0.5 text-[11px] font-medium text-[#38BDF8]">
        <Send className="h-3 w-3" />
        Telegram
      </span>
    );
  }
  if (lower === "discord") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#818CF8]/25 bg-[#818CF8]/10 px-2 py-0.5 text-[11px] font-medium text-[#A5B4FC]">
        <MessageSquare className="h-3 w-3" />
        Discord
      </span>
    );
  }
  if (lower === "slack") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#E879F9]/25 bg-[#E879F9]/10 px-2 py-0.5 text-[11px] font-medium text-[#F0ABFC]">
        <Hash className="h-3 w-3" />
        Slack
      </span>
    );
  }
  if (lower === "api") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#94A3B8]/25 bg-[#94A3B8]/10 px-2 py-0.5 text-[11px] font-medium text-[#CBD5E1]">
        <Globe className="h-3 w-3" />
        API
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-[#00D1FF]/25 bg-[#00D1FF]/10 px-2 py-0.5 text-[11px] font-medium text-[#00D1FF]">
      <Terminal className="h-3 w-3" />
      /scan
    </span>
  );
}

export function ActionBadge({ action }: { action: string }) {
  const map: Record<string, string> = {
    deleted: "text-[#F87171] bg-[#EF4444]/10 border-[#EF4444]/25",
    muted: "text-[#FB923C] bg-[#F97316]/10 border-[#F97316]/25",
    blocked: "text-[#F87171] bg-[#EF4444]/10 border-[#EF4444]/25",
    warned: "text-[#FBBF24] bg-[#F59E0B]/10 border-[#F59E0B]/25",
    allowed: "text-[#94A3B8] bg-[#1A2234] border-[#2A3449]",
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
        map[action] ?? map.allowed
      }`}
    >
      {action}
    </span>
  );
}

export function formatRelativeTime(isoDate: string): string {
  const diffSec = Math.max(
    1,
    Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000)
  );
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
