import type {
  PipelineData,
  BotMessageMetadata,
  ConfusionMatrix,
} from "@/db/schema";

export type NavTab =
  | "overview"
  | "simulator"
  | "scans"
  | "groups"
  | "policies"
  | "campaigns"
  | "feedback"
  | "evaluation";

export interface UserProfile {
  id: number;
  email: string;
  name: string;
  role: string;
  createdAt: string;
}

export interface GroupRecord {
  id: number;
  name: string;
  platform: "telegram" | "discord" | "slack";
  externalId: string;
  memberCount: number;
  warnThreshold: number;
  blockThreshold: number;
  actionMode: "warn" | "delete" | "mute";
  autoExpandShorteners: boolean;
  enableSandbox: boolean;
  enableMessageNlp: boolean;
  botActive: boolean;
  totalScanned: number;
  threatsBlocked: number;
  createdAt: string;
  updatedAt: string;
}

export interface ScanRecord {
  id: number;
  rawInput: string;
  normalizedUrl: string;
  domain: string;
  source: string;
  groupId: number | null;
  groupName?: string | null;
  groupPlatform?: string | null;
  campaignId: number | null;
  campaignName?: string | null;
  submittedBy: string;
  verdict: "safe" | "suspicious" | "malicious";
  riskScore: number;
  actionTaken: string;
  explanation: string;
  latencyMs: number;
  cacheHit: boolean;
  ssrfBlocked: boolean;
  pipelineData: PipelineData;
  createdAt: string;
}

export interface PolicyRuleRecord {
  id: number;
  pattern: string;
  ruleType: "allow" | "block";
  matchType: "domain" | "wildcard" | "ip" | "keyword";
  scope: "global" | "group";
  groupId: number | null;
  groupName?: string | null;
  reason: string;
  createdBy: string;
  hitCount: number;
  createdAt: string;
}

export interface CampaignRecord {
  id: number;
  name: string;
  targetedBrand: string;
  kitSignature: string;
  sharedIp: string;
  sharedAsn: string;
  certFingerprint: string;
  severity: "critical" | "high" | "medium";
  status: "active" | "monitoring" | "mitigated";
  linkedScanCount: number;
  actualLinkedCount?: number;
  notes: string;
  firstSeenAt: string;
  lastSeenAt: string;
  sampleScans?: Array<{
    id: number;
    domain: string;
    normalizedUrl: string;
    riskScore: number;
    verdict: string;
    createdAt: string;
  }>;
}

export interface FeedbackRecord {
  id: number;
  scanId: number;
  reportType: "false_positive" | "false_negative";
  expectedVerdict: "safe" | "suspicious" | "malicious";
  reportedBy: string;
  notes: string;
  status: "pending" | "approved" | "rejected" | "queued_for_retrain";
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
  scan: {
    id: number;
    domain: string;
    normalizedUrl: string;
    verdict: string;
    riskScore: number;
    explanation: string;
    source: string;
  };
}

export interface BotMessageRecord {
  id: number;
  groupId: number;
  senderName: string;
  senderRole: "member" | "admin" | "bot";
  content: string;
  isDeleted: boolean;
  scanId: number | null;
  botMetadata: BotMessageMetadata | null;
  createdAt: string;
}

export interface ModelEvaluationRecord {
  id: number;
  modelVersion: string;
  datasetSplit: string;
  precisionAtLowFpr: number;
  falsePositiveRate: number;
  recall: number;
  rocAuc: number;
  prAuc: number;
  gsbRecallOnFresh: number;
  medianLatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  confusionMatrix: ConfusionMatrix;
  evaluatedAt: string;
}

export interface OverviewResponse {
  kpis: {
    totalLinksScanned: number;
    totalThreatsBlocked: number;
    liveScanCount: number;
    maliciousCount: number;
    suspiciousCount: number;
    safeCount: number;
    ssrfBlockedCount: number;
    medianLatencyMs: number;
    cacheEntryCount: number;
    totalCacheHits: number;
    cacheHitRate: number;
    activeCampaignsCount: number;
    connectedGroupsCount: number;
    totalGroupsCount: number;
    pendingFeedbackCount: number;
    policyRulesCount: number;
    precisionAtLowFpr: number;
    falsePositiveRate: number;
  };
  timeline: Array<{
    label: string;
    safe: number;
    suspicious: number;
    malicious: number;
  }>;
  recentScans: ScanRecord[];
  activeCampaigns: CampaignRecord[];
  groups: GroupRecord[];
  latestEvaluation: ModelEvaluationRecord | null;
}
