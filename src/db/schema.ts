import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  real,
} from "drizzle-orm/pg-core";

export interface ShapFeature {
  feature: string;
  displayName: string;
  value: string;
  impact: number; // positive = riskier, negative = safer
}

export interface ThreatIntelEngineResult {
  engine: string;
  status: "clean" | "suspicious" | "malicious";
  detail: string;
  cached: boolean;
}

export interface PipelineData {
  layer1_extraction: {
    rawUrl: string;
    normalizedUrl: string;
    obfuscationDetected: boolean;
    obfuscationTypes: string[];
    homographDetected: boolean;
    punycodeHost: string | null;
    shortenerExpanded: boolean;
    redirectChain: string[];
    ssrfBlocked: boolean;
    ssrfReason: string | null;
  };
  layer2_lexical: {
    urlLength: number;
    digitRatio: number;
    subdomainCount: number;
    specialCharCount: number;
    entropy: number;
    suspiciousKeywords: string[];
    suspiciousTld: string | null;
    isIpHost: boolean;
    typosquattingTarget: string | null;
    editDistance: number | null;
    lexicalScore: number;
  };
  layer3_threatIntel: {
    engines: ThreatIntelEngineResult[];
    flaggedCount: number;
    totalEngines: number;
    policyOverride: {
      ruleId: number;
      ruleType: "allow" | "block";
      pattern: string;
      reason: string;
    } | null;
  };
  layer4_hostDomain: {
    domainAgeDays: number;
    registrar: string;
    createdDate: string;
    ipAddress: string;
    asn: string;
    hostingProvider: string;
    sslIssuer: string;
    sslAgeDays: number;
    hasValidSsl: boolean;
    dnsRecords: {
      hasMx: boolean;
      hasSpf: boolean;
      hasDmarc: boolean;
      aRecordCount: number;
    };
  };
  layer5_sandbox: {
    executed: boolean;
    skippedReason: string | null;
    screenshotUrl: string | null;
    finalUrl: string;
    pageTitle: string;
    hasPasswordForm: boolean;
    hiddenIframesCount: number;
    obfuscatedJsDetected: boolean;
    autoDownloadDetected: boolean;
    brandImpersonation: string | null;
    sandboxDurationMs: number;
  };
  layer6_ml: {
    modelVersion: string;
    xgboostScore: number;
    charCnnScore: number;
    ensembleScore: number;
    confidence: number;
    shapFeatures: ShapFeature[];
  };
  layer7_messageNlp: {
    analyzed: boolean;
    messageSnippet: string | null;
    scamProbability: number;
    detectedTriggers: string[];
  };
}

export interface BotMessageMetadata {
  verdict?: "safe" | "suspicious" | "malicious";
  riskScore?: number;
  explanation?: string;
  actionTaken?: "allowed" | "warned" | "deleted" | "muted" | "blocked";
  normalizedUrl?: string;
  latencyMs?: number;
  cacheHit?: boolean;
  isCommand?: boolean;
}

export interface ConfusionMatrix {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("admin"), // 'admin' | 'analyst' | 'moderator'
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const groups = pgTable("groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  platform: text("platform").notNull(), // 'telegram' | 'discord' | 'slack'
  externalId: text("external_id").notNull(),
  memberCount: integer("member_count").notNull().default(0),
  warnThreshold: integer("warn_threshold").notNull().default(40),
  blockThreshold: integer("block_threshold").notNull().default(75),
  actionMode: text("action_mode").notNull().default("warn"), // 'warn' | 'delete' | 'mute'
  autoExpandShorteners: boolean("auto_expand_shorteners").notNull().default(true),
  enableSandbox: boolean("enable_sandbox").notNull().default(true),
  enableMessageNlp: boolean("enable_message_nlp").notNull().default(true),
  botActive: boolean("bot_active").notNull().default(true),
  totalScanned: integer("total_scanned").notNull().default(0),
  threatsBlocked: integer("threats_blocked").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const campaigns = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  targetedBrand: text("targeted_brand").notNull(),
  kitSignature: text("kit_signature").notNull(),
  sharedIp: text("shared_ip").notNull(),
  sharedAsn: text("shared_asn").notNull(),
  certFingerprint: text("cert_fingerprint").notNull(),
  severity: text("severity").notNull().default("high"), // 'critical' | 'high' | 'medium'
  status: text("status").notNull().default("active"), // 'active' | 'mitigated' | 'monitoring'
  linkedScanCount: integer("linked_scan_count").notNull().default(0),
  notes: text("notes").notNull().default(""),
  firstSeenAt: timestamp("first_seen_at").defaultNow().notNull(),
  lastSeenAt: timestamp("last_seen_at").defaultNow().notNull(),
});

export const scans = pgTable("scans", {
  id: serial("id").primaryKey(),
  rawInput: text("raw_input").notNull(),
  normalizedUrl: text("normalized_url").notNull(),
  domain: text("domain").notNull(),
  source: text("source").notNull().default("manual"), // 'manual' | 'telegram' | 'discord' | 'slack' | 'api'
  groupId: integer("group_id").references(() => groups.id, {
    onDelete: "set null",
  }),
  campaignId: integer("campaign_id").references(() => campaigns.id, {
    onDelete: "set null",
  }),
  submittedBy: text("submitted_by").notNull().default("Analyst"),
  verdict: text("verdict").notNull(), // 'safe' | 'suspicious' | 'malicious'
  riskScore: integer("risk_score").notNull(),
  actionTaken: text("action_taken").notNull().default("allowed"), // 'allowed' | 'warned' | 'deleted' | 'muted' | 'blocked'
  explanation: text("explanation").notNull(),
  latencyMs: integer("latency_ms").notNull(),
  cacheHit: boolean("cache_hit").notNull().default(false),
  ssrfBlocked: boolean("ssrf_blocked").notNull().default(false),
  pipelineData: jsonb("pipeline_data").$type<PipelineData>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const policyRules = pgTable("policy_rules", {
  id: serial("id").primaryKey(),
  pattern: text("pattern").notNull(),
  ruleType: text("rule_type").notNull(), // 'allow' | 'block'
  matchType: text("match_type").notNull().default("domain"), // 'domain' | 'wildcard' | 'ip' | 'keyword'
  scope: text("scope").notNull().default("global"), // 'global' | 'group'
  groupId: integer("group_id").references(() => groups.id, {
    onDelete: "cascade",
  }),
  reason: text("reason").notNull(),
  createdBy: text("created_by").notNull().default("admin"),
  hitCount: integer("hit_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const feedbackReports = pgTable("feedback_reports", {
  id: serial("id").primaryKey(),
  scanId: integer("scan_id")
    .notNull()
    .references(() => scans.id, { onDelete: "cascade" }),
  reportType: text("report_type").notNull(), // 'false_positive' | 'false_negative'
  expectedVerdict: text("expected_verdict").notNull(), // 'safe' | 'suspicious' | 'malicious'
  reportedBy: text("reported_by").notNull(),
  notes: text("notes").notNull(),
  status: text("status").notNull().default("pending"), // 'pending' | 'approved' | 'rejected' | 'queued_for_retrain'
  reviewedBy: text("reviewed_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const botMessages = pgTable("bot_messages", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id")
    .notNull()
    .references(() => groups.id, { onDelete: "cascade" }),
  senderName: text("sender_name").notNull(),
  senderRole: text("sender_role").notNull().default("member"), // 'member' | 'admin' | 'bot'
  content: text("content").notNull(),
  isDeleted: boolean("is_deleted").notNull().default(false),
  scanId: integer("scan_id").references(() => scans.id, {
    onDelete: "set null",
  }),
  botMetadata: jsonb("bot_metadata").$type<BotMessageMetadata>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const urlCache = pgTable("url_cache", {
  id: serial("id").primaryKey(),
  normalizedUrl: text("normalized_url").notNull().unique(),
  verdict: text("verdict").notNull(),
  riskScore: integer("risk_score").notNull(),
  explanation: text("explanation").notNull(),
  pipelineData: jsonb("pipeline_data").$type<PipelineData>().notNull(),
  hitCount: integer("hit_count").notNull().default(1),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const modelEvaluations = pgTable("model_evaluations", {
  id: serial("id").primaryKey(),
  modelVersion: text("model_version").notNull(),
  datasetSplit: text("dataset_split").notNull(),
  precisionAtLowFpr: real("precision_at_low_fpr").notNull(),
  falsePositiveRate: real("false_positive_rate").notNull(),
  recall: real("recall").notNull(),
  rocAuc: real("roc_auc").notNull(),
  prAuc: real("pr_auc").notNull(),
  gsbRecallOnFresh: real("gsb_recall_on_fresh").notNull(),
  medianLatencyMs: integer("median_latency_ms").notNull(),
  p95LatencyMs: integer("p95_latency_ms").notNull(),
  p99LatencyMs: integer("p99_latency_ms").notNull(),
  confusionMatrix: jsonb("confusion_matrix").$type<ConfusionMatrix>().notNull(),
  evaluatedAt: timestamp("evaluated_at").defaultNow().notNull(),
});
