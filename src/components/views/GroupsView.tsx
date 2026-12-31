"use client";

import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Power,
  Users,
  ShieldAlert,
  Play,
  X,
  Loader2,
  Sliders,
} from "lucide-react";
import type { GroupRecord } from "@/types/linkguard";
import { PlatformBadge } from "@/components/shared/VerdictBadge";

interface GroupsViewProps {
  groups: GroupRecord[];
  onCreateGroup: (payload: {
    name: string;
    platform: "telegram" | "discord" | "slack";
    externalId: string;
    memberCount: number;
    warnThreshold: number;
    blockThreshold: number;
    actionMode: "warn" | "delete" | "mute";
  }) => Promise<void>;
  onUpdateGroup: (
    id: number,
    patch: Partial<GroupRecord>
  ) => Promise<void>;
  onDeleteGroup: (id: number) => Promise<void>;
  onOpenSimulator: (groupId: number) => void;
}

export function GroupsView({
  groups,
  onCreateGroup,
  onUpdateGroup,
  onDeleteGroup,
  onOpenSimulator,
}: GroupsViewProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [saving, setSaving] = useState(false);

  // Create form state
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState<"telegram" | "discord" | "slack">("telegram");
  const [externalId, setExternalId] = useState("");
  const [memberCount, setMemberCount] = useState(250);
  const [warnThreshold, setWarnThreshold] = useState(40);
  const [blockThreshold, setBlockThreshold] = useState(75);
  const [actionMode, setActionMode] = useState<"warn" | "delete" | "mute">("delete");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !externalId.trim() || saving) return;
    setSaving(true);
    try {
      await onCreateGroup({
        name: name.trim(),
        platform,
        externalId: externalId.trim(),
        memberCount,
        warnThreshold,
        blockThreshold,
        actionMode,
      });
      setName("");
      setExternalId("");
      setShowCreateModal(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1F2937] bg-[#121826] p-5">
        <div>
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Connected Communities &amp; Admin Controls
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Configure per-group risk thresholds, automated moderation actions (warn, delete, mute), and pipeline layers. Changes take effect immediately in the Live Bot Simulator.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#00D1FF] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#38BDF8]"
        >
          <Plus className="h-4 w-4" />
          Connect New Group
        </button>
      </div>

      {/* Group Cards Grid */}
      {groups.length === 0 ? (
        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-12 text-center">
          <Users className="mx-auto h-9 w-9 text-[#64748B]" />
          <h3 className="mt-3 text-sm font-semibold text-[#F8FAFC]">
            No Connected Communities
          </h3>
          <p className="mt-1 text-xs text-[#64748B]">
            Add LinkGuard to a Telegram group, Discord server, or Slack workspace.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {groups.map((g) => (
            <article
              key={g.id}
              className={`rounded-xl border bg-[#121826] p-5 transition ${
                g.botActive
                  ? "border-[#1F2937]"
                  : "border-[#1F2937] opacity-75"
              }`}
            >
              {/* Card Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#F8FAFC]">
                      {g.name}
                    </h3>
                    <PlatformBadge platform={g.platform} />
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                        g.botActive
                          ? "bg-[#10B981]/12 text-[#34D399]"
                          : "bg-[#64748B]/20 text-[#94A3B8]"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          g.botActive ? "bg-[#10B981]" : "bg-[#64748B]"
                        }`}
                      />
                      {g.botActive ? "ACTIVE" : "PAUSED"}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#64748B]">
                    ID: {g.externalId} · {g.memberCount.toLocaleString()} members
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onOpenSimulator(g.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#00D1FF]/35 bg-[#00D1FF]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#00D1FF] hover:bg-[#00D1FF]/20"
                  >
                    <Play className="h-3 w-3" />
                    Test Bot
                  </button>
                  <button
                    onClick={() =>
                      onUpdateGroup(g.id, { botActive: !g.botActive })
                    }
                    className={`rounded-lg border p-1.5 transition ${
                      g.botActive
                        ? "border-[#10B981]/30 bg-[#10B981]/10 text-[#34D399]"
                        : "border-[#2A3449] bg-[#1A2234] text-[#94A3B8]"
                    }`}
                    title={g.botActive ? "Pause bot" : "Resume bot"}
                  >
                    <Power className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => onDeleteGroup(g.id)}
                    className="rounded-lg border border-[#2A3449] bg-[#1A2234] p-1.5 text-[#94A3B8] hover:border-[#EF4444]/40 hover:text-[#F87171]"
                    title="Disconnect group"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Group Stats Strip */}
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-[#1F2937] bg-[#0B0F17] p-3">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-[#64748B]">
                    Links Scanned
                  </span>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#F8FAFC] tabular-nums">
                    {g.totalScanned.toLocaleString()}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-[#64748B]">
                    Threats Blocked
                  </span>
                  <p className="mt-0.5 flex items-center gap-1.5 font-mono text-base font-bold text-[#F87171] tabular-nums">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {g.threatsBlocked.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Action Mode Segmented Control */}
              <div className="mt-4">
                <label className="block text-[11px] font-medium text-[#94A3B8] mb-1.5">
                  Malicious Link Enforcement Action
                </label>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-[#1F2937] bg-[#0B0F17] p-1">
                  {(["warn", "delete", "mute"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateGroup(g.id, { actionMode: mode })}
                      className={`rounded-md py-1.5 text-xs font-semibold capitalize transition ${
                        g.actionMode === mode
                          ? mode === "mute"
                            ? "bg-[#EF4444]/20 text-[#FCA5A5] border border-[#EF4444]/35"
                            : mode === "delete"
                            ? "bg-[#F59E0B]/20 text-[#FCD34D] border border-[#F59E0B]/35"
                            : "bg-[#00D1FF]/20 text-[#00D1FF] border border-[#00D1FF]/35"
                          : "text-[#94A3B8] hover:text-[#F8FAFC]"
                      }`}
                    >
                      {mode === "warn"
                        ? "Warn Only"
                        : mode === "delete"
                        ? "Auto-Delete"
                        : "Delete + Mute"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Risk Threshold Sliders */}
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-[#94A3B8]">Warn Threshold</span>
                    <span className="font-mono font-semibold text-[#FBBF24]">
                      ≥ {g.warnThreshold}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={Math.min(70, g.blockThreshold - 5)}
                    value={g.warnThreshold}
                    onChange={(e) =>
                      onUpdateGroup(g.id, {
                        warnThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#F59E0B]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-[#94A3B8]">Block Threshold</span>
                    <span className="font-mono font-semibold text-[#F87171]">
                      ≥ {g.blockThreshold}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={Math.max(30, g.warnThreshold + 5)}
                    max={95}
                    value={g.blockThreshold}
                    onChange={(e) =>
                      onUpdateGroup(g.id, {
                        blockThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#EF4444]"
                  />
                </div>
              </div>

              {/* Pipeline Layer Toggles */}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#1F2937] pt-3.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGroup(g.id, {
                      autoExpandShorteners: !g.autoExpandShorteners,
                    })
                  }
                  className={`rounded-md border px-2.5 py-1 font-medium transition ${
                    g.autoExpandShorteners
                      ? "border-[#00D1FF]/35 bg-[#00D1FF]/10 text-[#00D1FF]"
                      : "border-[#2A3449] bg-[#0B0F17] text-[#64748B]"
                  }`}
                >
                  Shortener Expansion: {g.autoExpandShorteners ? "ON" : "OFF"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGroup(g.id, { enableSandbox: !g.enableSandbox })
                  }
                  className={`rounded-md border px-2.5 py-1 font-medium transition ${
                    g.enableSandbox
                      ? "border-[#00D1FF]/35 bg-[#00D1FF]/10 text-[#00D1FF]"
                      : "border-[#2A3449] bg-[#0B0F17] text-[#64748B]"
                  }`}
                >
                  Playwright Sandbox: {g.enableSandbox ? "ON" : "OFF"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGroup(g.id, {
                      enableMessageNlp: !g.enableMessageNlp,
                    })
                  }
                  className={`rounded-md border px-2.5 py-1 font-medium transition ${
                    g.enableMessageNlp
                      ? "border-[#00D1FF]/35 bg-[#00D1FF]/10 text-[#00D1FF]"
                      : "border-[#2A3449] bg-[#0B0F17] text-[#64748B]"
                  }`}
                >
                  Scam Text NLP: {g.enableMessageNlp ? "ON" : "OFF"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Connect New Group Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#2A3449] bg-[#121826] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#00D1FF]" />
                <h3 className="text-base font-semibold text-[#F8FAFC]">
                  Connect New Community Group
                </h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="rounded p-1 text-[#64748B] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Group / Server Name
                  </label>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., AI Systems Club"
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#00D1FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Platform
                  </label>
                  <select
                    value={platform}
                    onChange={(e) =>
                      setPlatform(
                        e.target.value as "telegram" | "discord" | "slack"
                      )
                    }
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-sm text-[#F8FAFC]"
                  >
                    <option value="telegram">Telegram</option>
                    <option value="discord">Discord</option>
                    <option value="slack">Slack</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    External Chat / Guild / Workspace ID
                  </label>
                  <input
                    required
                    type="text"
                    value={externalId}
                    onChange={(e) => setExternalId(e.target.value)}
                    placeholder="-100198842100 or guild_991"
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#00D1FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Estimated Members
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={memberCount}
                    onChange={(e) => setMemberCount(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-sm text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Warn ≥
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={80}
                    value={warnThreshold}
                    onChange={(e) => setWarnThreshold(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-sm text-[#FBBF24]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Block ≥
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={99}
                    value={blockThreshold}
                    onChange={(e) => setBlockThreshold(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-sm text-[#F87171]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Action Mode
                  </label>
                  <select
                    value={actionMode}
                    onChange={(e) =>
                      setActionMode(
                        e.target.value as "warn" | "delete" | "mute"
                      )
                    }
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-2.5 py-2 text-sm text-[#F8FAFC]"
                  >
                    <option value="warn">Warn</option>
                    <option value="delete">Delete</option>
                    <option value="mute">Delete + Mute</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-[#2A3449] bg-[#1A2234] px-4 py-2 text-xs font-medium text-[#CBD5E1]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#00D1FF] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#38BDF8] disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Connect Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
