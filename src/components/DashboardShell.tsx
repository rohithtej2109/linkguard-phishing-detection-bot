"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ShieldCheck,
  LayoutDashboard,
  Bot,
  Activity,
  Users,
  ShieldAlert,
  Radar,
  Flag,
  BarChart3,
  LogOut,
  Menu,
  X,
  Lock,
  Terminal,
  Cpu,
} from "lucide-react";
import type {
  CampaignRecord,
  FeedbackRecord,
  GroupRecord,
  ModelEvaluationRecord,
  NavTab,
  OverviewResponse,
  PolicyRuleRecord,
  ScanRecord,
  UserProfile,
} from "@/types/linkguard";
import { AuthScreen } from "./auth/AuthScreen";
import { ToastStack, type ToastItem } from "./shared/Toast";
import { ScanDetailDrawer } from "./shared/ScanDetailDrawer";
import { OverviewView } from "./views/OverviewView";
import { BotSimulatorView } from "./views/BotSimulatorView";
import { ScansView } from "./views/ScansView";
import { GroupsView } from "./views/GroupsView";
import { PoliciesView } from "./views/PoliciesView";
import { CampaignsView } from "./views/CampaignsView";
import { FeedbackView } from "./views/FeedbackView";
import { EvaluationView } from "./views/EvaluationView";
import type { DashboardBundle } from "@/lib/dashboard-data";
import {
  apiFetch,
  clearSessionToken,
  getSessionToken,
  safeJson,
} from "@/lib/client-api";

interface DashboardShellProps {
  initialUser: UserProfile | null;
  initialDashboard: DashboardBundle | null;
}

export function DashboardShell({
  initialUser,
  initialDashboard,
}: DashboardShellProps) {
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [restoringSession, setRestoringSession] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [simulatorGroupId, setSimulatorGroupId] = useState<number | null>(null);

  // Core state hydrated immediately when initialDashboard is provided
  const [overview, setOverview] = useState<OverviewResponse | null>(
    initialDashboard?.overview ?? null
  );
  const [scans, setScans] = useState<ScanRecord[]>(
    initialDashboard?.scans ?? []
  );
  const [groups, setGroups] = useState<GroupRecord[]>(
    initialDashboard?.groups ?? []
  );
  const [policies, setPolicies] = useState<PolicyRuleRecord[]>(
    initialDashboard?.policies ?? []
  );
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>(
    initialDashboard?.campaigns ?? []
  );
  const [feedback, setFeedback] = useState<FeedbackRecord[]>(
    initialDashboard?.feedback ?? []
  );
  const [evaluations, setEvaluations] = useState<ModelEvaluationRecord[]>(
    initialDashboard?.evaluations ?? []
  );
  const [queuedRetrainCount, setQueuedRetrainCount] = useState(
    initialDashboard?.queuedForRetrainCount ?? 0
  );
  const [cacheStats, setCacheStats] = useState(
    initialDashboard?.cacheStats ?? { entries: 0, totalHits: 0 }
  );
  const [loading, setLoading] = useState(!initialDashboard);

  const [selectedScan, setSelectedScan] = useState<ScanRecord | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  const notify = useCallback(
    (
      title: string,
      description?: string,
      tone: "success" | "error" | "info" = "success"
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, description, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const applyDashboardBundle = useCallback((bundle: DashboardBundle) => {
    setOverview(bundle.overview);
    setScans(bundle.scans);
    setGroups(bundle.groups);
    setPolicies(bundle.policies);
    setCampaigns(bundle.campaigns);
    setFeedback(bundle.feedback);
    setEvaluations(bundle.evaluations);
    setQueuedRetrainCount(bundle.queuedForRetrainCount);
    setCacheStats(bundle.cacheStats);
    setLoading(false);
  }, []);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/dashboard");
      if (res.status === 401) {
        clearSessionToken();
        setAuthNotice("Your session expired. Please sign in again.");
        setUser(null);
        return;
      }
      const data = await safeJson<{
        user?: UserProfile;
        dashboard?: DashboardBundle;
        error?: string;
      }>(res);
      if (!res.ok || !data?.dashboard) {
        notify(
          "Failed to load telemetry",
          data?.error ?? "Check server connection.",
          "error"
        );
        return;
      }
      applyDashboardBundle(data.dashboard);
    } catch {
      notify("Failed to load telemetry", "Check server connection.", "error");
    } finally {
      setLoading(false);
    }
  }, [applyDashboardBundle, notify]);

  // Restore session from client storage on reload inside cross-site iframes
  useEffect(() => {
    if (initialUser) {
      return;
    }
    const token = getSessionToken();
    if (!token) {
      return;
    }
    let cancelled = false;
    async function restore() {
      setRestoringSession(true);
      try {
        const res = await apiFetch("/api/dashboard");
        if (cancelled) return;
        if (res.ok) {
          const data = await safeJson<{
            user?: UserProfile;
            dashboard?: DashboardBundle;
          }>(res);
          if (!cancelled && data?.user && data?.dashboard) {
            applyDashboardBundle(data.dashboard);
            setUser(data.user);
            return;
          }
        }
        clearSessionToken();
      } catch {
        if (!cancelled) clearSessionToken();
      } finally {
        if (!cancelled) setRestoringSession(false);
      }
    }
    void restore();
    return () => {
      cancelled = true;
    };
  }, [initialUser, applyDashboardBundle]);

  // Keyboard shortcut Cmd+K / Ctrl+K focuses /scan input on Overview
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActiveTab("overview");
        setTimeout(() => scanInputRef.current?.focus(), 60);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  async function handleLogout() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore network errors on logout
    }
    clearSessionToken();
    setAuthNotice(null);
    setUser(null);
    setSelectedScan(null);
  }

  // === SCAN ACTIONS ===
  async function handleRunScan(
    url: string,
    bypassCache: boolean
  ): Promise<ScanRecord | null> {
    try {
      const res = await apiFetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, source: "manual", bypassCache }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("Scan failed", data.error, "error");
        return null;
      }
      const created: ScanRecord = data.scan;
      setScans((prev) => [created, ...prev]);
      notify(
        `Verdict: ${created.verdict.toUpperCase()} (${created.riskScore}/100)`,
        `${created.domain} · ${created.latencyMs}ms${created.cacheHit ? " (cache hit)" : ""}`,
        created.verdict === "safe" ? "success" : "info"
      );
      // Refresh overview KPIs & campaigns silently
      apiFetch("/api/overview")
        .then((r) => r.json())
        .then((d) => setOverview(d))
        .catch(() => {});
      return created;
    } catch {
      notify("Network error running pipeline", undefined, "error");
      return null;
    }
  }

  async function handleInspectScanId(scanId: number) {
    const existing = scans.find((s) => s.id === scanId);
    if (existing) {
      setSelectedScan(existing);
      return;
    }
    const res = await apiFetch(`/api/scans/${scanId}`);
    if (res.ok) {
      const data = await res.json();
      setSelectedScan(data.scan);
    } else {
      notify("Scan record not found", undefined, "error");
    }
  }

  async function handleDeleteScan(scanId: number) {
    const prevScans = scans;
    setScans((s) => s.filter((x) => x.id !== scanId));
    if (selectedScan?.id === scanId) setSelectedScan(null);
    const res = await apiFetch(`/api/scans/${scanId}`, { method: "DELETE" });
    if (!res.ok) {
      setScans(prevScans);
      notify("Failed to delete scan", undefined, "error");
      return;
    }
    notify("Scan deleted", `Removed scan #${scanId}`, "success");
    apiFetch("/api/overview")
      .then((r) => r.json())
      .then((d) => setOverview(d))
      .catch(() => {});
  }

  async function handleFlushCache() {
    const res = await apiFetch("/api/cache", { method: "DELETE" });
    if (res.ok) {
      setCacheStats({ entries: 0, totalHits: 0 });
      notify(
        "URL Cache flushed",
        "Next scan will execute full cold 7-layer pipeline.",
        "info"
      );
      apiFetch("/api/overview")
        .then((r) => r.json())
        .then((d) => setOverview(d))
        .catch(() => {});
    }
  }

  // === GROUP CRUD (Optimistic Updates) ===
  async function handleCreateGroup(payload: {
    name: string;
    platform: "telegram" | "discord" | "slack";
    externalId: string;
    memberCount: number;
    warnThreshold: number;
    blockThreshold: number;
    actionMode: "warn" | "delete" | "mute";
  }) {
    const res = await apiFetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("Failed to connect group", data.error, "error");
      return;
    }
    setGroups((prev) => [data.group, ...prev]);
    notify("Group connected", `${data.group.name} (${data.group.platform}) is now protected.`);
  }

  async function handleUpdateGroup(id: number, patch: Partial<GroupRecord>) {
    const prev = groups;
    setGroups((list) =>
      list.map((g) => (g.id === id ? { ...g, ...patch } : g))
    );
    const res = await apiFetch(`/api/groups/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      setGroups(prev);
      notify("Failed to save group settings", undefined, "error");
      return;
    }
    const data = await res.json();
    setGroups((list) => list.map((g) => (g.id === id ? data.group : g)));
  }

  async function handleDeleteGroup(id: number) {
    const prev = groups;
    const target = groups.find((g) => g.id === id);
    setGroups((list) => list.filter((g) => g.id !== id));
    const res = await apiFetch(`/api/groups/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setGroups(prev);
      notify("Failed to disconnect group", undefined, "error");
      return;
    }
    notify("Group disconnected", target?.name, "info");
  }

  // === POLICY RULES CRUD ===
  async function handleCreatePolicy(payload: {
    pattern: string;
    ruleType: "allow" | "block";
    matchType: "domain" | "wildcard" | "ip" | "keyword";
    scope: "global" | "group";
    groupId: number | null;
    reason: string;
  }) {
    const res = await apiFetch("/api/policies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("Failed to create rule", data.error, "error");
      return;
    }
    const groupName = payload.groupId
      ? groups.find((g) => g.id === payload.groupId)?.name ?? null
      : null;
    setPolicies((prev) => [{ ...data.rule, groupName }, ...prev]);
    notify(
      `${payload.ruleType === "allow" ? "Allowlist" : "Blocklist"} rule added`,
      payload.pattern
    );
  }

  async function handleQuickDomainPolicy(
    domain: string,
    ruleType: "allow" | "block"
  ) {
    await handleCreatePolicy({
      pattern: domain,
      ruleType,
      matchType: "domain",
      scope: "global",
      groupId: null,
      reason: `Added directly from Scan Forensics drawer by ${user?.name ?? "Analyst"}`,
    });
  }

  async function handleUpdatePolicy(
    id: number,
    patch: Partial<PolicyRuleRecord>
  ) {
    const prev = policies;
    setPolicies((list) =>
      list.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );
    const res = await apiFetch(`/api/policies/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      setPolicies(prev);
      notify("Failed to update policy rule", undefined, "error");
      return;
    }
    notify("Policy rule updated");
  }

  async function handleDeletePolicy(id: number) {
    const prev = policies;
    setPolicies((list) => list.filter((r) => r.id !== id));
    const res = await apiFetch(`/api/policies/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setPolicies(prev);
      notify("Failed to delete rule", undefined, "error");
      return;
    }
    notify("Policy rule removed", undefined, "info");
  }

  // === CAMPAIGNS CRUD ===
  async function handleCreateCampaign(payload: {
    name: string;
    targetedBrand: string;
    kitSignature: string;
    sharedIp: string;
    sharedAsn: string;
    certFingerprint: string;
    severity: "critical" | "high" | "medium";
    notes: string;
  }) {
    const res = await apiFetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("Failed to create campaign", data.error, "error");
      return;
    }
    setCampaigns((prev) => [data.campaign, ...prev]);
    notify("Campaign cluster created", data.campaign.name);
  }

  async function handleUpdateCampaign(
    id: number,
    patch: Partial<CampaignRecord>
  ) {
    const prev = campaigns;
    setCampaigns((list) =>
      list.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
    const res = await apiFetch(`/api/campaigns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      setCampaigns(prev);
      notify("Failed to update campaign", undefined, "error");
      return;
    }
    notify("Campaign status updated");
  }

  async function handleDeleteCampaign(id: number) {
    const prev = campaigns;
    setCampaigns((list) => list.filter((c) => c.id !== id));
    const res = await apiFetch(`/api/campaigns/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setCampaigns(prev);
      notify("Failed to delete campaign", undefined, "error");
      return;
    }
    notify("Campaign deleted", undefined, "info");
  }

  // === FEEDBACK LOOP CRUD ===
  async function handleCreateFeedback(payload: {
    scanId: number;
    reportType: "false_positive" | "false_negative";
    expectedVerdict: "safe" | "suspicious" | "malicious";
    notes: string;
  }) {
    const res = await apiFetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("Failed to log feedback", data.error, "error");
      return;
    }
    setFeedback((prev) => [data.report, ...prev]);
    notify(
      "Feedback logged",
      "Added to human-in-the-loop review queue for ML retraining."
    );
  }

  async function handleReviewFeedback(
    id: number,
    status: "approved" | "rejected" | "queued_for_retrain",
    createPolicyRule = false
  ) {
    const prev = feedback;
    setFeedback((list) =>
      list.map((f) =>
        f.id === id
          ? { ...f, status, reviewedBy: user?.name ?? "Analyst" }
          : f
      )
    );
    const res = await apiFetch(`/api/feedback/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, createPolicyRule }),
    });
    if (!res.ok) {
      setFeedback(prev);
      notify("Failed to review feedback", undefined, "error");
      return;
    }
    if (status === "queued_for_retrain") {
      setQueuedRetrainCount((c) => c + 1);
    }
    if (createPolicyRule) {
      apiFetch("/api/policies")
        .then((r) => r.json())
        .then((d) => setPolicies(d.rules ?? []))
        .catch(() => {});
    }
    notify(
      createPolicyRule
        ? "Approved & Policy Synced"
        : `Feedback marked ${status.replace(/_/g, " ")}`,
      createPolicyRule
        ? "Auto-created global override rule and invalidated URL cache."
        : undefined
    );
  }

  async function handleDeleteFeedback(id: number) {
    const prev = feedback;
    setFeedback((list) => list.filter((f) => f.id !== id));
    const res = await apiFetch(`/api/feedback/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setFeedback(prev);
      notify("Failed to delete report", undefined, "error");
      return;
    }
    notify("Feedback report deleted", undefined, "info");
  }

  // === MODEL RETRAIN ===
  async function handleTriggerRetrain() {
    const res = await apiFetch("/api/evaluations", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      notify("Retraining run failed", data.error, "error");
      return;
    }
    setEvaluations((prev) => [data.evaluation, ...prev]);
    setQueuedRetrainCount(0);
    setFeedback((list) =>
      list.map((f) =>
        f.status === "queued_for_retrain"
          ? { ...f, status: "approved", reviewedBy: `${user?.name} (Retrain)` }
          : f
      )
    );
    notify(
      `Deployed ${data.evaluation.modelVersion}`,
      `Precision ${(data.evaluation.precisionAtLowFpr * 100).toFixed(1)}% @ ${(data.evaluation.falsePositiveRate * 100).toFixed(2)}% FPR`
    );
  }

  if (restoringSession) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-[#F8FAFC] flex flex-col items-center justify-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#00D1FF]/35 bg-[#121826] shadow-[0_0_25px_rgba(0,209,255,0.18)]">
          <ShieldCheck className="h-6 w-6 text-[#00D1FF] animate-pulse" />
        </div>
        <p className="font-mono text-xs uppercase tracking-widest text-[#94A3B8]">
          Restoring LinkGuard Session...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        initialNotice={authNotice}
        onAuthenticated={(u, bundle) => {
          setAuthNotice(null);
          if (bundle) {
            applyDashboardBundle(bundle);
          } else {
            void loadAllData();
          }
          setUser(u);
        }}
      />
    );
  }

  const pendingFeedbackCount = feedback.filter((f) => f.status === "pending").length;
  const activeCampaignCount = campaigns.filter((c) => c.status === "active").length;

  const navItems: Array<{
    key: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    badgeTone?: "cyan" | "red" | "amber";
  }> = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    {
      key: "simulator",
      label: "Live Bot Simulator",
      icon: Bot,
      badge: "DEMO",
      badgeTone: "cyan",
    },
    { key: "scans", label: "Scan Feed", icon: Activity, badge: scans.length },
    {
      key: "groups",
      label: "Connected Groups",
      icon: Users,
      badge: groups.length,
    },
    {
      key: "policies",
      label: "Allow / Block Lists",
      icon: ShieldAlert,
      badge: policies.length,
    },
    {
      key: "campaigns",
      label: "Campaign Clusters",
      icon: Radar,
      badge: activeCampaignCount > 0 ? activeCampaignCount : undefined,
      badgeTone: "red",
    },
    {
      key: "feedback",
      label: "Feedback Queue",
      icon: Flag,
      badge: pendingFeedbackCount > 0 ? pendingFeedbackCount : undefined,
      badgeTone: "amber",
    },
    { key: "evaluation", label: "ML Evaluation", icon: BarChart3 },
  ];

  const pageMeta: Record<NavTab, { title: string; subtitle: string }> = {
    overview: {
      title: "Security Operations Overview",
      subtitle: "Real-time 7-layer phishing detection & bot telemetry",
    },
    simulator: {
      title: "Live Bot Demo Simulator",
      subtitle:
        "Post malicious test links or /scan <url> in Telegram, Discord & Slack channels",
    },
    scans: {
      title: "Live Scan Feed",
      subtitle: "Searchable audit trail of all URL analyses & verdicts",
    },
    groups: {
      title: "Connected Groups & Admin Controls",
      subtitle: "Per-community risk thresholds, actions, and pipeline toggles",
    },
    policies: {
      title: "Allowlist & Blocklist Rules",
      subtitle: "Global and per-group deterministic overrides",
    },
    campaigns: {
      title: "Phishing Campaign Clustering",
      subtitle: "Threat actors grouped by kit signature, shared IP/ASN & cert",
    },
    feedback: {
      title: "False-Positive & Retraining Loop",
      subtitle: "Analyst triage feeding periodic XGBoost/CharCNN updates",
    },
    evaluation: {
      title: "ML Evaluation & Telemetry",
      subtitle:
        "Time+domain split benchmarks, ROC/PR vs Google Safe Browsing & latency",
    },
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F8FAFC] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#1F2937] bg-[#0D131F]">
        <div className="flex h-16 items-center gap-3 border-b border-[#1F2937] px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#00D1FF]/35 bg-[#121826] shadow-[0_0_16px_rgba(0,209,255,0.18)]">
            <ShieldCheck className="h-5 w-5 text-[#00D1FF]" />
          </div>
          <div>
            <span className="text-sm font-bold tracking-tight text-[#F8FAFC]">
              LinkGuard
            </span>
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
              SOC Bot Console
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium transition ${
                  active
                    ? "bg-[#00D1FF]/12 text-[#00D1FF] border border-[#00D1FF]/25"
                    : "text-[#94A3B8] border border-transparent hover:bg-[#121826] hover:text-[#F8FAFC]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      item.badgeTone === "cyan"
                        ? "bg-[#00D1FF]/20 text-[#00D1FF]"
                        : item.badgeTone === "red"
                        ? "bg-[#EF4444]/20 text-[#FCA5A5]"
                        : item.badgeTone === "amber"
                        ? "bg-[#F59E0B]/20 text-[#FCD34D]"
                        : "bg-[#1A2234] text-[#94A3B8]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Pipeline Health Footer */}
        <div className="border-t border-[#1F2937] p-4 space-y-3">
          <div className="rounded-lg border border-[#1F2937] bg-[#121826] p-3 text-[11px] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Pipeline Engine</span>
              <span className="inline-flex items-center gap-1 font-mono text-[#10B981]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
                ONLINE
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">SSRF Firewall</span>
              <span className="font-mono text-[#00D1FF]">ENFORCED</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Sandbox Workers</span>
              <span className="font-mono text-[#CBD5E1]">4 / 4 READY</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#F8FAFC]">
                {user.name}
              </p>
              <p className="truncate font-mono text-[10px] uppercase text-[#64748B]">
                {user.role} · {user.email}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg border border-[#2A3449] bg-[#1A2234] p-2 text-[#94A3B8] hover:border-[#EF4444]/40 hover:text-[#F87171]"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col border-r border-[#1F2937] bg-[#0D131F]">
            <div className="flex h-16 items-center justify-between border-b border-[#1F2937] px-5">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#00D1FF]" />
                <span className="text-sm font-bold text-[#F8FAFC]">
                  LinkGuard
                </span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="rounded p-1 text-[#94A3B8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setActiveTab(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium ${
                      active
                        ? "bg-[#00D1FF]/12 text-[#00D1FF]"
                        : "text-[#94A3B8] hover:bg-[#121826]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="rounded bg-[#1A2234] px-1.5 py-0.5 font-mono text-[10px]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-[#1F2937] p-4 flex items-center justify-between">
              <span className="text-xs text-[#CBD5E1]">{user.name}</span>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1 text-xs text-[#F87171]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Security Status Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#1F2937] bg-[#0B0F17]/90 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#1F2937] bg-[#121826] p-2 text-[#94A3B8] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-[#F8FAFC] sm:text-base">
                {pageMeta[activeTab].title}
              </h1>
              <p className="hidden truncate text-xs text-[#64748B] sm:block">
                {pageMeta[activeTab].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => {
                setActiveTab("overview");
                setTimeout(() => scanInputRef.current?.focus(), 60);
              }}
              className="hidden md:inline-flex items-center gap-2 rounded-lg border border-[#2A3449] bg-[#121826] px-3 py-1.5 font-mono text-xs text-[#94A3B8] hover:border-[#00D1FF]/40 hover:text-[#F8FAFC]"
            >
              <Terminal className="h-3.5 w-3.5 text-[#00D1FF]" />
              <span>/scan</span>
              <kbd className="rounded bg-[#1A2234] px-1.5 py-0.5 text-[10px] text-[#64748B]">
                ⌘K
              </kbd>
            </button>

            <span className="hidden xl:inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/25 bg-[#10B981]/10 px-2.5 py-1.5 font-mono text-[11px] text-[#34D399]">
              <Lock className="h-3 w-3" />
              SSRF Guard ON
            </span>

            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#121826] px-2.5 py-1.5 font-mono text-[11px] text-[#94A3B8]">
              <Cpu className="h-3 w-3 text-[#00D1FF]" />
              v2.4
            </span>
          </div>
        </header>

        {/* Active View Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1480px] w-full mx-auto">
          {activeTab === "overview" && (
            <OverviewView
              data={overview}
              loading={loading}
              onRefresh={loadAllData}
              onRunScan={handleRunScan}
              onSelectScan={setSelectedScan}
              onNavigate={setActiveTab}
              scanInputRef={scanInputRef}
            />
          )}

          {activeTab === "simulator" && (
            <BotSimulatorView
              key={simulatorGroupId ?? "default"}
              groups={groups}
              initialGroupId={simulatorGroupId}
              onInspectScanId={handleInspectScanId}
              onNavigate={setActiveTab}
              onScanCreated={(scan) => {
                setScans((prev) => [scan, ...prev]);
                apiFetch("/api/overview")
                  .then((r) => r.json())
                  .then((d) => setOverview(d))
                  .catch(() => {});
                apiFetch("/api/groups")
                  .then((r) => r.json())
                  .then((d) => setGroups(d.groups ?? []))
                  .catch(() => {});
              }}
              onNotify={notify}
            />
          )}

          {activeTab === "scans" && (
            <ScansView
              scans={scans}
              groups={groups}
              loading={loading}
              onRefresh={loadAllData}
              onSelectScan={setSelectedScan}
              onRunScan={handleRunScan}
              onDeleteScan={handleDeleteScan}
              onFlushCache={handleFlushCache}
            />
          )}

          {activeTab === "groups" && (
            <GroupsView
              groups={groups}
              onCreateGroup={handleCreateGroup}
              onUpdateGroup={handleUpdateGroup}
              onDeleteGroup={handleDeleteGroup}
              onOpenSimulator={(gid) => {
                setSimulatorGroupId(gid);
                setActiveTab("simulator");
              }}
            />
          )}

          {activeTab === "policies" && (
            <PoliciesView
              rules={policies}
              groups={groups}
              onCreateRule={handleCreatePolicy}
              onUpdateRule={handleUpdatePolicy}
              onDeleteRule={handleDeletePolicy}
            />
          )}

          {activeTab === "campaigns" && (
            <CampaignsView
              campaigns={campaigns}
              onCreateCampaign={handleCreateCampaign}
              onUpdateCampaign={handleUpdateCampaign}
              onDeleteCampaign={handleDeleteCampaign}
              onInspectScanId={handleInspectScanId}
              onBlockSharedIp={async (ip, campaignName) => {
                await handleCreatePolicy({
                  pattern: ip,
                  ruleType: "block",
                  matchType: "ip",
                  scope: "global",
                  groupId: null,
                  reason: `Shared hosting IP from campaign: ${campaignName}`,
                });
              }}
            />
          )}

          {activeTab === "feedback" && (
            <FeedbackView
              reports={feedback}
              scans={scans}
              onCreateFeedback={handleCreateFeedback}
              onReviewFeedback={handleReviewFeedback}
              onDeleteFeedback={handleDeleteFeedback}
              onInspectScanId={handleInspectScanId}
            />
          )}

          {activeTab === "evaluation" && (
            <EvaluationView
              evaluations={evaluations}
              queuedForRetrainCount={queuedRetrainCount}
              cacheStats={cacheStats}
              onTriggerRetrain={handleTriggerRetrain}
              onFlushCache={handleFlushCache}
            />
          )}
        </main>
      </div>

      {/* Global 7-Layer Scan Forensics Drawer */}
      <ScanDetailDrawer
        scan={selectedScan}
        onClose={() => setSelectedScan(null)}
        onCreatePolicy={handleQuickDomainPolicy}
        onSubmitFeedback={async (scanId, reportType, expectedVerdict, notes) => {
          await handleCreateFeedback({
            scanId,
            reportType,
            expectedVerdict,
            notes,
          });
        }}
        onRescan={async (url) => {
          const fresh = await handleRunScan(url, true);
          if (fresh) setSelectedScan(fresh);
        }}
        onDelete={handleDeleteScan}
      />

      {/* Global Toast Notifications */}
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
