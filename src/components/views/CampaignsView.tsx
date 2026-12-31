"use client";

import React, { useState } from "react";
import {
  Radar,
  Plus,
  Trash2,
  Server,
  KeyRound,
  Cpu,
  ExternalLink,
  X,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import type { CampaignRecord } from "@/types/linkguard";
import { formatRelativeTime } from "@/components/shared/VerdictBadge";

interface CampaignsViewProps {
  campaigns: CampaignRecord[];
  onCreateCampaign: (payload: {
    name: string;
    targetedBrand: string;
    kitSignature: string;
    sharedIp: string;
    sharedAsn: string;
    certFingerprint: string;
    severity: "critical" | "high" | "medium";
    notes: string;
  }) => Promise<void>;
  onUpdateCampaign: (
    id: number,
    patch: Partial<CampaignRecord>
  ) => Promise<void>;
  onDeleteCampaign: (id: number) => Promise<void>;
  onInspectScanId: (scanId: number) => Promise<void>;
  onBlockSharedIp: (ip: string, campaignName: string) => Promise<void>;
}

export function CampaignsView({
  campaigns,
  onCreateCampaign,
  onUpdateCampaign,
  onDeleteCampaign,
  onInspectScanId,
  onBlockSharedIp,
}: CampaignsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [targetedBrand, setTargetedBrand] = useState("");
  const [kitSignature, setKitSignature] = useState("kit_phish_v1.0");
  const [sharedIp, setSharedIp] = useState("185.220.102.77");
  const [sharedAsn, setSharedAsn] = useState("AS205100 BulletProof Hosting Ltd");
  const [certFingerprint, setCertFingerprint] = useState(
    "SHA256:AB:44:91:F0:2C:7E:88:11"
  );
  const [severity, setSeverity] = useState<"critical" | "high" | "medium">(
    "high"
  );
  const [notes, setNotes] = useState("");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !targetedBrand.trim() || saving) return;
    setSaving(true);
    try {
      await onCreateCampaign({
        name: name.trim(),
        targetedBrand: targetedBrand.trim(),
        kitSignature: kitSignature.trim(),
        sharedIp: sharedIp.trim(),
        sharedAsn: sharedAsn.trim(),
        certFingerprint: certFingerprint.trim(),
        severity,
        notes: notes.trim(),
      });
      setName("");
      setTargetedBrand("");
      setNotes("");
      setModalOpen(false);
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
            Phishing Campaign Clustering
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Automatically correlates malicious links sharing identical phishing kit DOM signatures, hosting IP/ASNs, or TLS certificate fingerprints.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#00D1FF] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#38BDF8]"
        >
          <Plus className="h-4 w-4" />
          New Campaign Cluster
        </button>
      </div>

      {/* Campaign Cards */}
      {campaigns.length === 0 ? (
        <div className="rounded-xl border border-[#1F2937] bg-[#121826] p-12 text-center">
          <Radar className="mx-auto h-9 w-9 text-[#64748B]" />
          <h3 className="mt-3 text-sm font-semibold text-[#F8FAFC]">
            No Phishing Campaigns Tracked
          </h3>
          <p className="mt-1 text-xs text-[#64748B]">
            Create a cluster to group recurring phishing kits and block their shared infrastructure.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {campaigns.map((camp) => (
            <article
              key={camp.id}
              className="rounded-xl border border-[#1F2937] bg-[#121826] p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          camp.severity === "critical"
                            ? "bg-[#EF4444]/15 text-[#F87171] border border-[#EF4444]/35"
                            : camp.severity === "high"
                            ? "bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/35"
                            : "bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/35"
                        }`}
                      >
                        {camp.severity}
                      </span>
                      <h3 className="text-sm font-semibold text-[#F8FAFC]">
                        {camp.name}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      Targeted Brand:{" "}
                      <strong className="text-[#F8FAFC]">
                        {camp.targetedBrand}
                      </strong>{" "}
                      · Last seen {formatRelativeTime(camp.lastSeenAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      value={camp.status}
                      onChange={(e) =>
                        onUpdateCampaign(camp.id, {
                          status: e.target.value as
                            | "active"
                            | "monitoring"
                            | "mitigated",
                        })
                      }
                      className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase ${
                        camp.status === "active"
                          ? "border-[#EF4444]/35 bg-[#EF4444]/12 text-[#F87171]"
                          : camp.status === "monitoring"
                          ? "border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#FBBF24]"
                          : "border-[#10B981]/35 bg-[#10B981]/12 text-[#34D399]"
                      }`}
                    >
                      <option value="active" className="bg-[#0B0F17] text-[#F8FAFC]">
                        Active
                      </option>
                      <option
                        value="monitoring"
                        className="bg-[#0B0F17] text-[#F8FAFC]"
                      >
                        Monitoring
                      </option>
                      <option
                        value="mitigated"
                        className="bg-[#0B0F17] text-[#F8FAFC]"
                      >
                        Mitigated
                      </option>
                    </select>
                    <button
                      onClick={() => onDeleteCampaign(camp.id)}
                      className="rounded-lg border border-[#2A3449] bg-[#1A2234] p-1.5 text-[#94A3B8] hover:border-[#EF4444]/40 hover:text-[#F87171]"
                      title="Delete campaign"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Infrastructure Fingerprint Grid */}
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-lg border border-[#1F2937] bg-[#0B0F17] p-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Cpu className="h-3.5 w-3.5 shrink-0 text-[#00D1FF]" />
                    <span className="truncate font-mono text-[11px] text-[#CBD5E1]">
                      {camp.kitSignature}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <Server className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                    <span className="truncate font-mono text-[11px] text-[#CBD5E1]">
                      {camp.sharedIp}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0 sm:col-span-2">
                    <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                    <span className="truncate font-mono text-[11px] text-[#94A3B8]">
                      {camp.certFingerprint} · {camp.sharedAsn}
                    </span>
                  </div>
                </div>

                {camp.notes && (
                  <p className="mt-3 text-xs leading-relaxed text-[#94A3B8]">
                    {camp.notes}
                  </p>
                )}

                {/* Linked Scans */}
                {camp.sampleScans && camp.sampleScans.length > 0 && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[11px] text-[#64748B] mb-2">
                      <span>
                        Correlated URLs ({camp.actualLinkedCount ?? camp.linkedScanCount})
                      </span>
                      <span>Click to inspect</span>
                    </div>
                    <div className="space-y-1.5">
                      {camp.sampleScans.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => onInspectScanId(s.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#1F2937] bg-[#0B0F17] px-3 py-2 text-left text-xs hover:border-[#00D1FF]/40"
                        >
                          <span className="truncate font-mono text-[#CBD5E1]">
                            {s.normalizedUrl}
                          </span>
                          <span className="inline-flex items-center gap-1.5 shrink-0 font-mono text-[11px] font-semibold text-[#F87171]">
                            {s.riskScore}/100
                            <ExternalLink className="h-3 w-3 text-[#00D1FF]" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#1F2937] pt-3.5">
                <span className="font-mono text-[11px] text-[#64748B]">
                  {camp.linkedScanCount} total hits blocked
                </span>
                <button
                  onClick={() => onBlockSharedIp(camp.sharedIp, camp.name)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-1.5 text-[11px] font-semibold text-[#F87171] hover:bg-[#EF4444]/20"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Global-Block Shared IP
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Campaign Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#2A3449] bg-[#121826] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#F8FAFC]">
                Create Phishing Campaign Cluster
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-[#64748B] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-5 space-y-3.5">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Campaign Name
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Coinbase KYC Seed Harvester #9"
                  className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-sm text-[#F8FAFC]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Targeted Brand
                  </label>
                  <input
                    required
                    type="text"
                    value={targetedBrand}
                    onChange={(e) => setTargetedBrand(e.target.value)}
                    placeholder="Coinbase"
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Severity
                  </label>
                  <select
                    value={severity}
                    onChange={(e) =>
                      setSeverity(
                        e.target.value as "critical" | "high" | "medium"
                      )
                    }
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 text-sm text-[#F8FAFC]"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Kit Signature
                  </label>
                  <input
                    required
                    type="text"
                    value={kitSignature}
                    onChange={(e) => setKitSignature(e.target.value)}
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Shared IP
                  </label>
                  <input
                    required
                    type="text"
                    value={sharedIp}
                    onChange={(e) => setSharedIp(e.target.value)}
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Shared ASN &amp; Cert Fingerprint
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    type="text"
                    value={sharedAsn}
                    onChange={(e) => setSharedAsn(e.target.value)}
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                  />
                  <input
                    required
                    type="text"
                    value={certFingerprint}
                    onChange={(e) => setCertFingerprint(e.target.value)}
                    className="w-full rounded-lg border border-[#2A3449] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Analyst TTP Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe kit behavior, lures, or rotation schedule..."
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
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Create Cluster
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
