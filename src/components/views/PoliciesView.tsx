"use client";

import React, { useMemo, useState } from "react";
import {
  ShieldCheck,
  ShieldX,
  Plus,
  Trash2,
  Search,
  Edit3,
  X,
  Loader2,
  Globe,
} from "lucide-react";
import type { GroupRecord, PolicyRuleRecord } from "@/types/linkguard";

interface PoliciesViewProps {
  rules: PolicyRuleRecord[];
  groups: GroupRecord[];
  onCreateRule: (payload: {
    pattern: string;
    ruleType: "allow" | "block";
    matchType: "domain" | "wildcard" | "ip" | "keyword";
    scope: "global" | "group";
    groupId: number | null;
    reason: string;
  }) => Promise<void>;
  onUpdateRule: (
    id: number,
    patch: Partial<PolicyRuleRecord>
  ) => Promise<void>;
  onDeleteRule: (id: number) => Promise<void>;
}

export function PoliciesView({
  rules,
  groups,
  onCreateRule,
  onUpdateRule,
  onDeleteRule,
}: PoliciesViewProps) {
  const [tab, setTab] = useState<"all" | "allow" | "block">("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<PolicyRuleRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [pattern, setPattern] = useState("");
  const [ruleType, setRuleType] = useState<"allow" | "block">("allow");
  const [matchType, setMatchType] = useState<
    "domain" | "wildcard" | "ip" | "keyword"
  >("domain");
  const [scope, setScope] = useState<"global" | "group">("global");
  const [groupId, setGroupId] = useState<number | null>(null);
  const [reason, setReason] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rules.filter((r) => {
      if (tab !== "all" && r.ruleType !== tab) return false;
      if (q) {
        const hay = `${r.pattern} ${r.reason} ${r.groupName ?? "global"}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rules, tab, search]);

  function openCreate(defaultType: "allow" | "block" = "allow") {
    setEditingRule(null);
    setPattern("");
    setRuleType(defaultType);
    setMatchType("domain");
    setScope("global");
    setGroupId(null);
    setReason("");
    setModalOpen(true);
  }

  function openEdit(r: PolicyRuleRecord) {
    setEditingRule(r);
    setPattern(r.pattern);
    setRuleType(r.ruleType);
    setMatchType(r.matchType);
    setScope(r.scope);
    setGroupId(r.groupId);
    setReason(r.reason);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pattern.trim() || !reason.trim() || saving) return;
    setSaving(true);
    try {
      const resolvedGroupId =
        scope === "group" ? (groupId ?? groups[0]?.id ?? null) : null;
      if (editingRule) {
        await onUpdateRule(editingRule.id, {
          pattern: pattern.trim().toLowerCase(),
          ruleType,
          matchType,
          scope,
          groupId: resolvedGroupId,
          reason: reason.trim(),
        });
      } else {
        await onCreateRule({
          pattern: pattern.trim().toLowerCase(),
          ruleType,
          matchType,
          scope,
          groupId: resolvedGroupId,
          reason: reason.trim(),
        });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const allowCount = rules.filter((r) => r.ruleType === "allow").length;
  const blockCount = rules.filter((r) => r.ruleType === "block").length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1F2937] bg-[#121826] p-5">
        <div>
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Allowlist &amp; Blocklist Policies
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Deterministic policy overrides evaluated in Layer 3 before ML verdicts. Add university domains, internal tools, or zero-day phishing hosts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => openCreate("allow")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/35 bg-[#10B981]/12 px-3.5 py-2 text-xs font-semibold text-[#34D399] hover:bg-[#10B981]/20"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Allow Rule
          </button>
          <button
            onClick={() => openCreate("block")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/12 px-3.5 py-2 text-xs font-semibold text-[#F87171] hover:bg-[#EF4444]/20"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Block Rule
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1F2937] bg-[#121826] p-3.5">
        <div className="flex rounded-lg border border-[#2A3449] bg-[#0B0F17] p-0.5 text-xs">
          <button
            onClick={() => setTab("all")}
            className={`rounded-md px-3 py-1.5 font-medium ${
              tab === "all"
                ? "bg-[#1A2234] text-[#F8FAFC]"
                : "text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            All ({rules.length})
          </button>
          <button
            onClick={() => setTab("allow")}
            className={`rounded-md px-3 py-1.5 font-medium ${
              tab === "allow"
                ? "bg-[#10B981]/15 text-[#34D399]"
                : "text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            Allowlist ({allowCount})
          </button>
          <button
            onClick={() => setTab("block")}
            className={`rounded-md px-3 py-1.5 font-medium ${
              tab === "block"
                ? "bg-[#EF4444]/15 text-[#F87171]"
                : "text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            Blocklist ({blockCount})
          </button>
        </div>

        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search domain, IP, or audit reason..."
            className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] py-2 pl-8 pr-3 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00D1FF] focus:outline-none"
          />
        </div>
      </div>

      {/* Rules Table */}
      <div className="rounded-xl border border-[#1F2937] bg-[#121826] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Globe className="mx-auto h-9 w-9 text-[#64748B]" />
            <h3 className="mt-3 text-sm font-semibold text-[#F8FAFC]">
              No policy rules matched
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Create a domain allowlist or blocklist rule to enforce deterministic verdicts.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1F2937] bg-[#1A2234]/60 text-[11px] uppercase tracking-wider text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-3 font-medium">Policy</th>
                  <th className="px-4 py-3 font-medium">Pattern</th>
                  <th className="px-4 py-3 font-medium">Match Type</th>
                  <th className="px-4 py-3 font-medium">Scope</th>
                  <th className="px-4 py-3 font-medium">Audit Reason</th>
                  <th className="px-4 py-3 font-medium">Hits</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {filtered.map((rule) => (
                  <tr key={rule.id} className="hover:bg-[#1A2234]/40">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {rule.ruleType === "allow" ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#10B981]/30 bg-[#10B981]/12 px-2 py-0.5 text-[11px] font-semibold uppercase text-[#34D399]">
                          <ShieldCheck className="h-3 w-3" />
                          Allow
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-[#EF4444]/30 bg-[#EF4444]/12 px-2 py-0.5 text-[11px] font-semibold uppercase text-[#F87171]">
                          <ShieldX className="h-3 w-3" />
                          Block
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#F8FAFC]">
                      {rule.pattern}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded bg-[#1A2234] px-2 py-0.5 font-mono text-[10px] uppercase text-[#CBD5E1]">
                        {rule.matchType}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-[#CBD5E1]">
                      {rule.scope === "global"
                        ? "Global (All Bots)"
                        : rule.groupName ?? "Specific Group"}
                    </td>
                    <td className="px-4 py-3.5 max-w-xs text-[#94A3B8]">
                      <p className="truncate">{rule.reason}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-[#00D1FF]">
                      {rule.hitCount}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(rule)}
                          className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#1A2234] hover:text-[#F8FAFC]"
                          title="Edit rule"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteRule(rule.id)}
                          className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#EF4444]/15 hover:text-[#F87171]"
                          title="Delete rule"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Rule Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#2A3449] bg-[#121826] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#F8FAFC]">
                {editingRule ? "Edit Policy Rule" : "Create Policy Override Rule"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-[#64748B] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Action
                  </label>
                  <select
                    value={ruleType}
                    onChange={(e) =>
                      setRuleType(e.target.value as "allow" | "block")
                    }
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-sm text-[#F8FAFC]"
                  >
                    <option value="allow">Allowlist (Always Safe)</option>
                    <option value="block">Blocklist (Always Malicious)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Match Type
                  </label>
                  <select
                    value={matchType}
                    onChange={(e) =>
                      setMatchType(
                        e.target.value as
                          | "domain"
                          | "wildcard"
                          | "ip"
                          | "keyword"
                      )
                    }
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-sm text-[#F8FAFC]"
                  >
                    <option value="domain">Domain</option>
                    <option value="wildcard">Wildcard (*.edu)</option>
                    <option value="ip">IP Address</option>
                    <option value="keyword">URL Keyword</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Pattern
                </label>
                <input
                  required
                  type="text"
                  value={pattern}
                  onChange={(e) => setPattern(e.target.value)}
                  placeholder="e.g., *.university.edu or evil-login.tk"
                  className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#00D1FF] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Scope
                  </label>
                  <select
                    value={scope}
                    onChange={(e) =>
                      setScope(e.target.value as "global" | "group")
                    }
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-sm text-[#F8FAFC]"
                  >
                    <option value="global">Global (All Groups)</option>
                    <option value="group">Specific Group Only</option>
                  </select>
                </div>
                {scope === "group" && (
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Target Group
                    </label>
                    <select
                      value={groupId ?? groups[0]?.id ?? ""}
                      onChange={(e) => setGroupId(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-sm text-[#F8FAFC]"
                    >
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Audit Reason
                </label>
                <textarea
                  required
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Document why this override exists..."
                  className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#00D1FF] focus:outline-none"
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
                  className="inline-flex items-center gap-2 rounded-lg bg-[#00D1FF] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#38BDF8]"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingRule ? "Save Changes" : "Create Rule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
