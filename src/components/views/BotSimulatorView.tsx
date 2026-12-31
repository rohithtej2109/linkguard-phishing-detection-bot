"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Send,
  ShieldCheck,
  Trash2,
  Eye,
  EyeOff,
  SlidersHorizontal,
  ExternalLink,
  Loader2,
  Bot,
  Sparkles,
  AlertTriangle,
  MessageSquare,
} from "lucide-react";
import type {
  BotMessageRecord,
  GroupRecord,
  NavTab,
  ScanRecord,
} from "@/types/linkguard";
import {
  VerdictBadge,
  PlatformBadge,
  ActionBadge,
  formatRelativeTime,
} from "@/components/shared/VerdictBadge";
import { apiFetch } from "@/lib/client-api";

const DEMO_SCENARIOS = [
  {
    label: "PayPal Homograph Phish",
    sender: "@urgent_billing_bot",
    content:
      "Urgent: your account suspended! Verify within 24 hours at hxxp://p\u0430ypal-verify[.]tk/account/login",
    tone: "danger",
  },
  {
    label: "MetaMask Airdrop Scam",
    sender: "airdrop_claim#7742",
    content:
      "You won 4,500 tokens! Claim your airdrop now, connect wallet before timer expires: https://metamask-airdrop-claim.xyz/connect-wallet",
    tone: "danger",
  },
  {
    label: "Shortened bit.ly Link",
    sender: "@free_deals",
    content: "Check this security update link ASAP: https://bit.ly/paypal-sec-942",
    tone: "warn",
  },
  {
    label: "SSRF Cloud Metadata Attack",
    sender: "redteam_user",
    content: "/scan http://169.254.169.254/latest/meta-data/iam/security-credentials/",
    tone: "danger",
  },
  {
    label: "/scan Benign GitHub Link",
    sender: "alex.rivera",
    content:
      "/scan https://github.com/vercel/next.js/blob/canary/packages/next/src/server/app-render.tsx",
    tone: "safe",
  },
];

interface BotSimulatorViewProps {
  groups: GroupRecord[];
  initialGroupId?: number | null;
  onInspectScanId: (scanId: number) => Promise<void>;
  onNavigate: (tab: NavTab) => void;
  onScanCreated: (scan: ScanRecord) => void;
  onNotify: (title: string, description?: string, tone?: "success" | "error" | "info") => void;
}

export function BotSimulatorView({
  groups,
  initialGroupId,
  onInspectScanId,
  onNavigate,
  onScanCreated,
  onNotify,
}: BotSimulatorViewProps) {
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(
    initialGroupId ?? groups[0]?.id ?? null
  );
  const [messages, setMessages] = useState<BotMessageRecord[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [composerText, setComposerText] = useState("");
  const [senderAlias, setSenderAlias] = useState("@community_member");
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const effectiveGroupId =
    selectedGroupId ?? initialGroupId ?? groups[0]?.id ?? null;
  const activeGroup =
    groups.find((g) => g.id === effectiveGroupId) ?? groups[0] ?? null;
  const activeGroupId = activeGroup?.id ?? null;

  useEffect(() => {
    if (!activeGroupId) return;
    let cancelled = false;
    async function loadMessages() {
      setLoadingMsgs(true);
      try {
        const res = await apiFetch(`/api/bot/messages?groupId=${activeGroupId}`);
        const data = await res.json();
        if (!cancelled) {
          setMessages(data.messages ?? []);
        }
      } catch {
        if (!cancelled) {
          onNotify("Failed to load channel messages", undefined, "error");
        }
      } finally {
        if (!cancelled) setLoadingMsgs(false);
      }
    }
    void loadMessages();
    return () => {
      cancelled = true;
    };
  }, [activeGroupId, onNotify]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  async function sendMessage(text: string, customSender?: string) {
    if (!activeGroup || !text.trim() || sending) return;
    setSending(true);
    try {
      const res = await apiFetch("/api/bot/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: activeGroup.id,
          senderName: customSender ?? senderAlias,
          content: text.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("Message failed", data.error, "error");
        return;
      }

      setMessages((prev) => {
        const next = [...prev, data.userMessage];
        if (data.botReply) next.push(data.botReply);
        return next;
      });
      setComposerText("");

      if (data.scan) {
        onScanCreated(data.scan);
        if (data.scan.verdict === "malicious") {
          onNotify(
            `LinkGuard intercepted malicious link (${data.scan.riskScore}/100)`,
            `Action enforced: ${data.scan.actionTaken.toUpperCase()} in ${activeGroup.name}`,
            "info"
          );
        } else if (data.scan.verdict === "suspicious") {
          onNotify(
            `LinkGuard issued warning (${data.scan.riskScore}/100)`,
            data.scan.domain,
            "info"
          );
        }
      }
    } catch {
      onNotify("Network error posting to simulator", undefined, "error");
    } finally {
      setSending(false);
    }
  }

  async function clearChannel() {
    if (!activeGroup) return;
    const res = await apiFetch(`/api/bot/messages?groupId=${activeGroup.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMessages([]);
      onNotify("Channel cleared", `Reset simulated messages for ${activeGroup.name}`, "success");
    }
  }

  if (groups.length === 0) {
    return (
      <div className="rounded-2xl border border-[#1F2937] bg-[#121826] p-12 text-center">
        <MessageSquare className="mx-auto h-10 w-10 text-[#64748B]" />
        <h3 className="mt-4 text-base font-semibold text-[#F8FAFC]">
          No Groups Connected Yet
        </h3>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Connect a Telegram, Discord, or Slack community first to simulate live LinkGuard moderation.
        </p>
        <button
          onClick={() => onNavigate("groups")}
          className="mt-4 rounded-lg bg-[#00D1FF] px-4 py-2 text-xs font-semibold text-[#0B0F17]"
        >
          Connect a Group
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 min-h-[680px]">
      {/* Left Column: Connected Channel Selector */}
      <aside className="rounded-xl border border-[#1F2937] bg-[#121826] p-4 lg:col-span-4 flex flex-col">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Connected Channels
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Test real-time moderation &amp; /scan commands
            </p>
          </div>
          <button
            onClick={() => onNavigate("groups")}
            className="rounded-lg border border-[#2A3449] bg-[#1A2234] p-1.5 text-[#94A3B8] hover:text-[#F8FAFC]"
            title="Configure Group Admin Rules"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 space-y-2 flex-1 overflow-y-auto">
          {groups.map((g) => {
            const isSelected = activeGroup?.id === g.id;
            return (
              <button
                key={g.id}
                onClick={() => setSelectedGroupId(g.id)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? "border-[#00D1FF]/45 bg-[#00D1FF]/10"
                    : "border-[#1F2937] bg-[#0B0F17] hover:border-[#2A3449]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-[#F8FAFC]">
                    {g.name}
                  </span>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      g.botActive ? "bg-[#10B981]" : "bg-[#64748B]"
                    }`}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <PlatformBadge platform={g.platform} />
                  <span className="rounded bg-[#1A2234] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#94A3B8]">
                    {g.actionMode}
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-[#64748B]">
                    W:{g.warnThreshold} / B:{g.blockThreshold}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* 1-Click Attack Test Presets */}
        <div className="mt-4 border-t border-[#1F2937] pt-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#00D1FF]">
            <Sparkles className="h-3.5 w-3.5" />
            1-Click Demo Attack Scenarios
          </div>
          <p className="mt-1 text-[11px] text-[#64748B]">
            Simulate a member posting a malicious link into{" "}
            <strong className="text-[#CBD5E1]">{activeGroup?.name}</strong>:
          </p>
          <div className="mt-2.5 flex flex-col gap-1.5">
            {DEMO_SCENARIOS.map((sc) => (
              <button
                key={sc.label}
                disabled={sending}
                onClick={() => sendMessage(sc.content, sc.sender)}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition disabled:opacity-50 ${
                  sc.tone === "danger"
                    ? "border-[#EF4444]/25 bg-[#EF4444]/8 text-[#FCA5A5] hover:bg-[#EF4444]/15"
                    : sc.tone === "warn"
                    ? "border-[#F59E0B]/25 bg-[#F59E0B]/8 text-[#FCD34D] hover:bg-[#F59E0B]/15"
                    : "border-[#10B981]/25 bg-[#10B981]/8 text-[#6EE7B7] hover:bg-[#10B981]/15"
                }`}
              >
                <span>{sc.label}</span>
                <Send className="h-3 w-3 shrink-0 opacity-75" />
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Right Column: Live Simulated Group Chat Stream */}
      <section className="rounded-xl border border-[#1F2937] bg-[#121826] lg:col-span-8 flex flex-col overflow-hidden">
        {/* Channel Header */}
        {activeGroup && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2937] bg-[#1A2234]/60 px-5 py-3.5">
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-semibold text-[#F8FAFC]">
                  {activeGroup.name}
                </h3>
                <PlatformBadge platform={activeGroup.platform} />
                {!activeGroup.botActive && (
                  <span className="rounded bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FBBF24]">
                    BOT PAUSED
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#94A3B8]">
                <span>ID: {activeGroup.externalId}</span>
                <span>·</span>
                <span>
                  Mode:{" "}
                  <strong className="uppercase text-[#00D1FF]">
                    {activeGroup.actionMode}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Thresholds: Warn ≥{activeGroup.warnThreshold} / Block ≥
                  {activeGroup.blockThreshold}
                </span>
                <span>·</span>
                <span>
                  Sandbox: {activeGroup.enableSandbox ? "ON" : "OFF"}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigate("groups")}
                className="rounded-lg border border-[#2A3449] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:border-[#00D1FF]/40"
              >
                Edit Policy
              </button>
              <button
                onClick={clearChannel}
                className="rounded-lg border border-[#2A3449] bg-[#0B0F17] p-1.5 text-[#94A3B8] hover:text-[#F87171]"
                title="Clear simulated chat transcript"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Messages Area */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-5 space-y-4 bg-[radial-gradient(circle_at_top,rgba(0,209,255,0.03),transparent_55%),#0B0F17] max-h-[480px]"
        >
          {loadingMsgs ? (
            <div className="flex h-48 items-center justify-center text-xs text-[#64748B]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#00D1FF]" />
              Loading channel transcript...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-center">
              <Bot className="h-8 w-8 text-[#00D1FF]/60" />
              <p className="mt-2 text-sm font-medium text-[#CBD5E1]">
                LinkGuard Bot is monitoring this channel
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#64748B]">
                Post any message with a link, run <code className="font-mono text-[#00D1FF]">/scan &lt;url&gt;</code>, or click a test scenario on the left to watch real-time detection.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isBot = msg.senderRole === "bot";
              const revealed = Boolean(revealedIds[msg.id]);

              if (isBot) {
                const verdict = msg.botMetadata?.verdict ?? "safe";
                const borderTone =
                  verdict === "malicious"
                    ? "border-[#EF4444]/40 bg-[#EF4444]/8"
                    : verdict === "suspicious"
                    ? "border-[#F59E0B]/40 bg-[#F59E0B]/8"
                    : "border-[#10B981]/35 bg-[#10B981]/8";

                return (
                  <div key={msg.id} className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#00D1FF]/35 bg-[#121826]">
                      <ShieldCheck className="h-4 w-4 text-[#00D1FF]" />
                    </div>
                    <div
                      className={`max-w-2xl flex-1 rounded-xl border p-3.5 ${borderTone}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#00D1FF]">
                            LinkGuard Bot
                          </span>
                          <VerdictBadge verdict={verdict} size="xs" />
                          {msg.botMetadata?.riskScore !== undefined && (
                            <span className="font-mono text-[11px] font-semibold text-[#F8FAFC]">
                              Score {msg.botMetadata.riskScore}/100
                            </span>
                          )}
                          {msg.botMetadata?.actionTaken && (
                            <ActionBadge action={msg.botMetadata.actionTaken} />
                          )}
                          {msg.botMetadata?.latencyMs !== undefined && (
                            <span className="font-mono text-[10px] text-[#94A3B8]">
                              {msg.botMetadata.latencyMs}ms
                              {msg.botMetadata.cacheHit ? " (cache)" : ""}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-[#64748B]">
                          {formatRelativeTime(msg.createdAt)}
                        </span>
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-[#F8FAFC]">
                        {msg.content}
                      </p>

                      {msg.botMetadata?.normalizedUrl && (
                        <p className="mt-2 truncate rounded bg-[#0B0F17]/70 px-2 py-1 font-mono text-[11px] text-[#94A3B8]">
                          Expanded URL: {msg.botMetadata.normalizedUrl}
                        </p>
                      )}

                      {msg.scanId && (
                        <div className="mt-2.5 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => onInspectScanId(msg.scanId!)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#00D1FF]/35 bg-[#0B0F17]/80 px-2.5 py-1 text-[11px] font-semibold text-[#00D1FF] hover:bg-[#00D1FF]/15"
                          >
                            Inspect 7-Layer Forensics &amp; SHAP
                            <ExternalLink className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#2A3449] bg-[#1A2234] font-mono text-xs font-bold text-[#CBD5E1]">
                    {msg.senderName.replace(/^@/, "").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="max-w-2xl flex-1 rounded-xl border border-[#1F2937] bg-[#121826] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#F8FAFC]">
                          {msg.senderName}
                        </span>
                        {msg.isDeleted && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#EF4444]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F87171]">
                            <AlertTriangle className="h-3 w-3" />
                            REMOVED BY LINKGUARD
                          </span>
                        )}
                        {!msg.isDeleted &&
                          msg.botMetadata?.verdict === "safe" && (
                            <span className="rounded bg-[#10B981]/12 px-1.5 py-0.5 font-mono text-[10px] text-[#34D399]">
                              ✓ Link Verified Safe ({msg.botMetadata.riskScore}/100)
                            </span>
                          )}
                      </div>
                      <span className="font-mono text-[10px] text-[#64748B]">
                        {formatRelativeTime(msg.createdAt)}
                      </span>
                    </div>

                    {msg.isDeleted && !revealed ? (
                      <div className="mt-2 flex items-center justify-between rounded-lg border border-dashed border-[#EF4444]/30 bg-[#0B0F17] px-3 py-2">
                        <span className="text-xs italic text-[#94A3B8]">
                          Message deleted automatically to protect group members from phishing link.
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({ ...prev, [msg.id]: true }))
                          }
                          className="ml-3 inline-flex items-center gap-1 text-[11px] font-medium text-[#00D1FF] hover:underline shrink-0"
                        >
                          <Eye className="h-3 w-3" />
                          Reveal
                        </button>
                      </div>
                    ) : (
                      <div className="mt-1.5">
                        <p
                          className={`break-words text-xs leading-relaxed ${
                            msg.isDeleted
                              ? "line-through text-[#94A3B8]"
                              : "text-[#E2E8F0]"
                          }`}
                        >
                          {msg.content}
                        </p>
                        {msg.isDeleted && (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((prev) => ({
                                ...prev,
                                [msg.id]: false,
                              }))
                            }
                            className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#64748B] hover:text-[#CBD5E1]"
                          >
                            <EyeOff className="h-3 w-3" />
                            Hide redacted content
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Interactive Message / Command Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(composerText);
          }}
          className="border-t border-[#1F2937] bg-[#121826] p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#64748B]">Post as:</span>
            <input
              type="text"
              value={senderAlias}
              onChange={(e) => setSenderAlias(e.target.value)}
              className="w-44 rounded-md border border-[#2A3449] bg-[#0B0F17] px-2.5 py-1 font-mono text-xs text-[#CBD5E1] focus:border-[#00D1FF] focus:outline-none"
            />
            <span className="text-[11px] text-[#64748B]">
              Tip: Try posting normal text with a link OR{" "}
              <code className="font-mono text-[#00D1FF]">/scan &lt;url&gt;</code>
            </span>
          </div>

          <div className="flex gap-2.5">
            <input
              type="text"
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              placeholder={`Message #${activeGroup?.name ?? "group"} or type /scan <url>...`}
              className="flex-1 rounded-xl border border-[#2A3449] bg-[#0B0F17] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#00D1FF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !composerText.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00D1FF] px-4 py-2.5 text-xs font-semibold text-[#0B0F17] hover:bg-[#38BDF8] disabled:opacity-50"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
