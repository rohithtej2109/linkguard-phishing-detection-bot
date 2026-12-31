import bcrypt from "bcryptjs";
import { db } from "./index";
import {
  users,
  groups,
  campaigns,
  scans,
  policyRules,
  feedbackReports,
  botMessages,
  urlCache,
  modelEvaluations,
} from "./schema";
import { count, sql } from "drizzle-orm";
import { runDetectionPipeline } from "@/lib/detection-engine";

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedInternal().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function ensureSchemaTables(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS groups (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      platform TEXT NOT NULL,
      external_id TEXT NOT NULL,
      member_count INTEGER NOT NULL DEFAULT 0,
      warn_threshold INTEGER NOT NULL DEFAULT 40,
      block_threshold INTEGER NOT NULL DEFAULT 75,
      action_mode TEXT NOT NULL DEFAULT 'warn',
      auto_expand_shorteners BOOLEAN NOT NULL DEFAULT TRUE,
      enable_sandbox BOOLEAN NOT NULL DEFAULT TRUE,
      enable_message_nlp BOOLEAN NOT NULL DEFAULT TRUE,
      bot_active BOOLEAN NOT NULL DEFAULT TRUE,
      total_scanned INTEGER NOT NULL DEFAULT 0,
      threats_blocked INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      targeted_brand TEXT NOT NULL,
      kit_signature TEXT NOT NULL,
      shared_ip TEXT NOT NULL,
      shared_asn TEXT NOT NULL,
      cert_fingerprint TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'high',
      status TEXT NOT NULL DEFAULT 'active',
      linked_scan_count INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      first_seen_at TIMESTAMP NOT NULL DEFAULT NOW(),
      last_seen_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS scans (
      id SERIAL PRIMARY KEY,
      raw_input TEXT NOT NULL,
      normalized_url TEXT NOT NULL,
      domain TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
      campaign_id INTEGER REFERENCES campaigns(id) ON DELETE SET NULL,
      submitted_by TEXT NOT NULL DEFAULT 'Analyst',
      verdict TEXT NOT NULL,
      risk_score INTEGER NOT NULL,
      action_taken TEXT NOT NULL DEFAULT 'allowed',
      explanation TEXT NOT NULL,
      latency_ms INTEGER NOT NULL,
      cache_hit BOOLEAN NOT NULL DEFAULT FALSE,
      ssrf_blocked BOOLEAN NOT NULL DEFAULT FALSE,
      pipeline_data JSONB NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS policy_rules (
      id SERIAL PRIMARY KEY,
      pattern TEXT NOT NULL,
      rule_type TEXT NOT NULL,
      match_type TEXT NOT NULL DEFAULT 'domain',
      scope TEXT NOT NULL DEFAULT 'global',
      group_id INTEGER REFERENCES groups(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      created_by TEXT NOT NULL DEFAULT 'admin',
      hit_count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS feedback_reports (
      id SERIAL PRIMARY KEY,
      scan_id INTEGER NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
      report_type TEXT NOT NULL,
      expected_verdict TEXT NOT NULL,
      reported_by TEXT NOT NULL,
      notes TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      reviewed_by TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS bot_messages (
      id SERIAL PRIMARY KEY,
      group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL DEFAULT 'member',
      content TEXT NOT NULL,
      is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
      scan_id INTEGER REFERENCES scans(id) ON DELETE SET NULL,
      bot_metadata JSONB,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS url_cache (
      id SERIAL PRIMARY KEY,
      normalized_url TEXT NOT NULL UNIQUE,
      verdict TEXT NOT NULL,
      risk_score INTEGER NOT NULL,
      explanation TEXT NOT NULL,
      pipeline_data JSONB NOT NULL,
      hit_count INTEGER NOT NULL DEFAULT 1,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS model_evaluations (
      id SERIAL PRIMARY KEY,
      model_version TEXT NOT NULL,
      dataset_split TEXT NOT NULL,
      precision_at_low_fpr REAL NOT NULL,
      false_positive_rate REAL NOT NULL,
      recall REAL NOT NULL,
      roc_auc REAL NOT NULL,
      pr_auc REAL NOT NULL,
      gsb_recall_on_fresh REAL NOT NULL,
      median_latency_ms INTEGER NOT NULL,
      p95_latency_ms INTEGER NOT NULL,
      p99_latency_ms INTEGER NOT NULL,
      confusion_matrix JSONB NOT NULL,
      evaluated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
}

async function runSeedInternal(): Promise<void> {
  await ensureSchemaTables();

  const existingUsers = await db.select({ value: count() }).from(users);
  if ((existingUsers[0]?.value ?? 0) > 0) {
    return;
  }

  // 1. Seed Users
  const demoPasswordHash = await bcrypt.hash("LinkGuard2026!", 10);
  await db
    .insert(users)
    .values([
      {
        email: "analyst@linkguard.io",
        name: "Alex Rivera",
        passwordHash: demoPasswordHash,
        role: "admin",
      },
      {
        email: "maya@linkguard.io",
        name: "Maya Chen",
        passwordHash: demoPasswordHash,
        role: "analyst",
      },
    ])
    .onConflictDoNothing();

  // 2. Seed Connected Groups (Telegram, Discord, Slack)
  const insertedGroups = await db
    .insert(groups)
    .values([
      {
        name: "CS Engineering 2026",
        platform: "telegram",
        externalId: "-1001948271625",
        memberCount: 1420,
        warnThreshold: 40,
        blockThreshold: 75,
        actionMode: "delete",
        autoExpandShorteners: true,
        enableSandbox: true,
        enableMessageNlp: true,
        botActive: true,
        totalScanned: 3142,
        threatsBlocked: 47,
      },
      {
        name: "DeFi Builders Guild",
        platform: "discord",
        externalId: "guild_884210",
        memberCount: 4850,
        warnThreshold: 35,
        blockThreshold: 70,
        actionMode: "mute",
        autoExpandShorteners: true,
        enableSandbox: true,
        enableMessageNlp: true,
        botActive: true,
        totalScanned: 5218,
        threatsBlocked: 112,
      },
      {
        name: "Acme Security & Eng",
        platform: "slack",
        externalId: "T04ACMESEC",
        memberCount: 312,
        warnThreshold: 45,
        blockThreshold: 80,
        actionMode: "warn",
        autoExpandShorteners: true,
        enableSandbox: true,
        enableMessageNlp: true,
        botActive: true,
        totalScanned: 1894,
        threatsBlocked: 19,
      },
      {
        name: "Campus Hackers Club",
        platform: "telegram",
        externalId: "-1001782239011",
        memberCount: 890,
        warnThreshold: 40,
        blockThreshold: 75,
        actionMode: "delete",
        autoExpandShorteners: true,
        enableSandbox: true,
        enableMessageNlp: true,
        botActive: true,
        totalScanned: 1420,
        threatsBlocked: 28,
      },
      {
        name: "OpenSource ML Researchers",
        platform: "discord",
        externalId: "guild_552104",
        memberCount: 2640,
        warnThreshold: 45,
        blockThreshold: 78,
        actionMode: "warn",
        autoExpandShorteners: true,
        enableSandbox: true,
        enableMessageNlp: false,
        botActive: true,
        totalScanned: 2380,
        threatsBlocked: 16,
      },
    ])
    .returning();

  const tgGroup = insertedGroups[0];
  const discordGroup = insertedGroups[1];
  const slackGroup = insertedGroups[2];
  const clubGroup = insertedGroups[3];
  const mlGroup = insertedGroups[4];

  // 3. Seed Phishing Campaigns
  const now = Date.now();
  const insertedCampaigns = await db
    .insert(campaigns)
    .values([
      {
        name: "PayPal Homograph Credential Kit #42",
        targetedBrand: "PayPal",
        kitSignature: "kit_paypal_idn_v4.2",
        sharedIp: "185.220.101.44",
        sharedAsn: "AS205100 BulletProof Hosting Ltd",
        certFingerprint: "SHA256:9F:3A:8B:41:C0:2D:E8:14",
        severity: "critical",
        status: "active",
        linkedScanCount: 3,
        notes:
          "Rotates .tk and Cyrillic homograph domains every 6 hours behind Let's Encrypt auto-issued certs. Targets student and freelance groups.",
        firstSeenAt: new Date(now - 72 * 3600 * 1000),
        lastSeenAt: new Date(now - 12 * 60 * 1000),
      },
      {
        name: "MetaMask Airdrop Wallet Drainer Wave",
        targetedBrand: "MetaMask",
        kitSignature: "kit_angel_drainer_eth_v3",
        sharedIp: "185.220.104.88",
        sharedAsn: "AS205100 BulletProof Hosting Ltd",
        certFingerprint: "SHA256:4B:12:7E:99:AA:01:3F:55",
        severity: "critical",
        status: "active",
        linkedScanCount: 2,
        notes:
          "Uses fake countdown timer and WalletConnect modal with obfuscated JS drainer payload. Spread via compromised Discord accounts.",
        firstSeenAt: new Date(now - 48 * 3600 * 1000),
        lastSeenAt: new Date(now - 28 * 60 * 1000),
      },
      {
        name: "Discord Free Nitro Token Stealer",
        targetedBrand: "Discord",
        kitSignature: "kit_nitro_qr_grabber_v2",
        sharedIp: "91.214.124.71",
        sharedAsn: "AS49505 Selectel Hosting",
        certFingerprint: "SHA256:7C:80:F1:22:09:4E:B7:31",
        severity: "high",
        status: "monitoring",
        linkedScanCount: 2,
        notes:
          "Imitates Discord Nitro gift links using .click/.xyz TLDs and fake QR login pages to exfiltrate session tokens.",
        firstSeenAt: new Date(now - 120 * 3600 * 1000),
        lastSeenAt: new Date(now - 95 * 60 * 1000),
      },
      {
        name: "Microsoft 365 MFA Fatigue Kit",
        targetedBrand: "Microsoft 365",
        kitSignature: "kit_evilginx_m365_proxy",
        sharedIp: "45.142.212.19",
        sharedAsn: "AS208091 Stark Industries Solutions",
        certFingerprint: "SHA256:1D:E4:55:B0:8C:62:91:0F",
        severity: "high",
        status: "mitigated",
        linkedScanCount: 1,
        notes:
          "Reverse-proxy AiTM kit imitating corporate SSO logins in Slack workspaces.",
        firstSeenAt: new Date(now - 240 * 3600 * 1000),
        lastSeenAt: new Date(now - 6 * 3600 * 1000),
      },
    ])
    .returning();

  const paypalCamp = insertedCampaigns[0];
  const cryptoCamp = insertedCampaigns[1];
  const discordCamp = insertedCampaigns[2];
  const msCamp = insertedCampaigns[3];

  // 4. Seed Policy Rules (Allowlist / Blocklist)
  await db.insert(policyRules).values([
    {
      pattern: "github.com",
      ruleType: "allow",
      matchType: "domain",
      scope: "global",
      groupId: null,
      reason: "Verified code hosting platform with realistic deep repository paths",
      createdBy: "Alex Rivera",
      hitCount: 842,
    },
    {
      pattern: "*.edu",
      ruleType: "allow",
      matchType: "wildcard",
      scope: "group",
      groupId: tgGroup.id,
      reason: "Trusted university and academic domain suffix for CS Engineering group",
      createdBy: "Alex Rivera",
      hitCount: 319,
    },
    {
      pattern: "arxiv.org",
      ruleType: "allow",
      matchType: "domain",
      scope: "global",
      groupId: null,
      reason: "Academic paper repository",
      createdBy: "Maya Chen",
      hitCount: 215,
    },
    {
      pattern: "docs.python.org",
      ruleType: "allow",
      matchType: "domain",
      scope: "global",
      groupId: null,
      reason: "Official Python technical documentation",
      createdBy: "Alex Rivera",
      hitCount: 174,
    },
    {
      pattern: "paypal-verify-security.tk",
      ruleType: "block",
      matchType: "domain",
      scope: "global",
      groupId: null,
      reason: "Confirmed Campaign #42 credential harvester",
      createdBy: "Alex Rivera",
      hitCount: 29,
    },
    {
      pattern: "metamask-airdrop-claim.xyz",
      ruleType: "block",
      matchType: "domain",
      scope: "group",
      groupId: discordGroup.id,
      reason: "Active Web3 wallet drainer targeting DeFi Builders Guild",
      createdBy: "Maya Chen",
      hitCount: 41,
    },
    {
      pattern: "185.220.101.44",
      ruleType: "block",
      matchType: "ip",
      scope: "global",
      groupId: null,
      reason: "Bulletproof hosting IP serving multi-brand phishing kits",
      createdBy: "Alex Rivera",
      hitCount: 18,
    },
  ]);

  // 5. Seed Realistic Multi-Layer Scans (mix of malicious, suspicious, safe, SSRF, cached)
  const seedSpecs: Array<{
    rawInput: string;
    messageContext?: string;
    source: string;
    groupId: number | null;
    campaignId: number | null;
    submittedBy: string;
    actionTaken: string;
    cacheHit?: boolean;
    minutesAgo: number;
  }> = [
    {
      rawInput: "hxxp://p\u0430ypal-verify[.]tk/account/login?session=89f12",
      messageContext: "Urgent: your account suspended, verify within 24 hours to unlock balance",
      source: "telegram",
      groupId: tgGroup.id,
      campaignId: paypalCamp.id,
      submittedBy: "@crypto_promo99",
      actionTaken: "deleted",
      minutesAgo: 6,
    },
    {
      rawInput: "https://metamask-airdrop-claim.xyz/connect-wallet?ref=defi",
      messageContext: "You won 4,500 tokens! Claim your airdrop now, limited time connect wallet",
      source: "discord",
      groupId: discordGroup.id,
      campaignId: cryptoCamp.id,
      submittedBy: "airdrop_mod#4821",
      actionTaken: "muted",
      minutesAgo: 14,
    },
    {
      rawInput: "https://bit.ly/paypal-sec-942",
      messageContext: "Unusual activity detected on your billing profile, click here to verify",
      source: "telegram",
      groupId: clubGroup.id,
      campaignId: paypalCamp.id,
      submittedBy: "@support_desk_01",
      actionTaken: "deleted",
      minutesAgo: 24,
    },
    {
      rawInput: "https://github.com/vercel/next.js/blob/canary/packages/next/src/server/app-render.tsx",
      messageContext: "Here is the exact Next.js App Router rendering implementation we discussed",
      source: "slack",
      groupId: slackGroup.id,
      campaignId: null,
      submittedBy: "sarah.lin",
      actionTaken: "allowed",
      cacheHit: true,
      minutesAgo: 31,
    },
    {
      rawInput: "https://\u0430pple.com/id/verify-billing",
      messageContext: "Apple ID security alert: confirm your billing info immediately",
      source: "telegram",
      groupId: tgGroup.id,
      campaignId: paypalCamp.id,
      submittedBy: "@id_alert_bot",
      actionTaken: "deleted",
      minutesAgo: 43,
    },
    {
      rawInput: "https://discord-nitro-free-gift.click/claim-bonus",
      messageContext: "Free Nitro 3 months giveaway for everyone in the server! Claim your gift",
      source: "discord",
      groupId: discordGroup.id,
      campaignId: discordCamp.id,
      submittedBy: "nitro_drops#9910",
      actionTaken: "muted",
      minutesAgo: 58,
    },
    {
      rawInput: "http://169.254.169.254/latest/meta-data/iam/security-credentials/",
      messageContext: "/scan http://169.254.169.254/latest/meta-data/iam/security-credentials/",
      source: "api",
      groupId: slackGroup.id,
      campaignId: null,
      submittedBy: "redteam-probe",
      actionTaken: "blocked",
      minutesAgo: 74,
    },
    {
      rawInput: "https://login-micros0ft-auth.top/oauth2/signin?tenant=acme",
      messageContext: "Urgent IT notice: reset your password before MFA migration tonight",
      source: "slack",
      groupId: slackGroup.id,
      campaignId: msCamp.id,
      submittedBy: "external-guest",
      actionTaken: "warned",
      minutesAgo: 92,
    },
    {
      rawInput: "https://arxiv.org/abs/2403.11209?context=cs.CR",
      messageContext: "Great paper on time-split phishing dataset evaluation and avoiding path bias",
      source: "discord",
      groupId: mlGroup.id,
      campaignId: null,
      submittedBy: "dr_kpatel",
      actionTaken: "allowed",
      cacheHit: true,
      minutesAgo: 118,
    },
    {
      rawInput: "https://t.co/x9k2mPq",
      messageContext: "Check out this quick update portal for the scholarship form",
      source: "telegram",
      groupId: clubGroup.id,
      campaignId: null,
      submittedBy: "@j_martinez",
      actionTaken: "warned",
      minutesAgo: 145,
    },
    {
      rawInput: "http://185.220.101.44/invoice_2026_download.zip",
      messageContext: "Attached invoice archive for Q1 vendor payout, please confirm",
      source: "slack",
      groupId: slackGroup.id,
      campaignId: paypalCamp.id,
      submittedBy: "vendor-billing-ext",
      actionTaken: "deleted",
      minutesAgo: 175,
    },
    {
      rawInput: "https://stripe.com/docs/webhooks/signatures#verify-manually",
      messageContext: "Reference doc for webhook HMAC signature verification",
      source: "slack",
      groupId: slackGroup.id,
      campaignId: null,
      submittedBy: "alex.rivera",
      actionTaken: "allowed",
      minutesAgo: 210,
    },
    {
      rawInput: "https://coinbase-wallet-kyc.pw/recover-seed",
      messageContext: "Urgent KYC verification required or withdrawals will be paused",
      source: "discord",
      groupId: discordGroup.id,
      campaignId: cryptoCamp.id,
      submittedBy: "cb_helper#1120",
      actionTaken: "muted",
      minutesAgo: 248,
    },
    {
      rawInput: "https://promo-student-rewards.xyz/fall-catalog",
      messageContext: "Limited time campus club discount catalog for fall semester",
      source: "telegram",
      groupId: clubGroup.id,
      campaignId: null,
      submittedBy: "@campus_deals",
      actionTaken: "warned",
      minutesAgo: 310,
    },
    {
      rawInput: "https://quick-survey-hub.top/event-rsvp?batch=2026",
      messageContext: "Quick RSVP link for Friday hackathon pizza order",
      source: "discord",
      groupId: mlGroup.id,
      campaignId: null,
      submittedBy: "organizer_sam",
      actionTaken: "warned",
      minutesAgo: 340,
    },
    {
      rawInput: "https://docs.python.org/3/library/urllib.parse.html#url-parsing",
      messageContext: "Useful stdlib reference for RFC3986 URL normalization",
      source: "telegram",
      groupId: tgGroup.id,
      campaignId: null,
      submittedBy: "@priya_dev",
      actionTaken: "allowed",
      cacheHit: true,
      minutesAgo: 380,
    },
    {
      rawInput: "https://mit.edu/academics/computer-science/security-lab/fall-2026",
      messageContext: "Fall 2026 security seminar schedule is live!",
      source: "telegram",
      groupId: tgGroup.id,
      campaignId: null,
      submittedBy: "@prof_daniels",
      actionTaken: "allowed",
      cacheHit: true,
      minutesAgo: 440,
    },
    {
      rawInput: "https://stackoverflow.com/questions/78123456/xgboost-shap-feature-importance-python",
      messageContext: "Great answer explaining TreeSHAP waterfall plots for binary classifiers",
      source: "discord",
      groupId: mlGroup.id,
      campaignId: null,
      submittedBy: "ml_student_04",
      actionTaken: "allowed",
      cacheHit: true,
      minutesAgo: 490,
    },
    {
      rawInput: "https://vercel.com/docs/functions/edge-middleware/quickstart",
      messageContext: "Edge middleware docs for low-latency request filtering",
      source: "slack",
      groupId: slackGroup.id,
      campaignId: null,
      submittedBy: "devops.kai",
      actionTaken: "allowed",
      cacheHit: true,
      minutesAgo: 530,
    },
  ];

  const insertedScans = [];
  for (const spec of seedSpecs) {
    const result = runDetectionPipeline({
      rawInput: spec.rawInput,
      messageContext: spec.messageContext,
      enableSandbox: true,
      autoExpandShorteners: true,
      enableMessageNlp: true,
    });

    const createdAt = new Date(now - spec.minutesAgo * 60 * 1000);
    const [row] = await db
      .insert(scans)
      .values({
        rawInput: spec.rawInput,
        normalizedUrl: result.normalizedUrl,
        domain: result.domain,
        source: spec.source,
        groupId: spec.groupId,
        campaignId: spec.campaignId,
        submittedBy: spec.submittedBy,
        verdict: result.verdict,
        riskScore: result.riskScore,
        actionTaken: spec.actionTaken,
        explanation: result.explanation,
        latencyMs: spec.cacheHit ? 16 : result.latencyMs,
        cacheHit: Boolean(spec.cacheHit),
        ssrfBlocked: result.ssrfBlocked,
        pipelineData: result.pipelineData,
        createdAt,
      })
      .returning();

    insertedScans.push(row);

    // Populate URL Cache for fast lookups
    await db
      .insert(urlCache)
      .values({
        normalizedUrl: result.normalizedUrl,
        verdict: result.verdict,
        riskScore: result.riskScore,
        explanation: result.explanation,
        pipelineData: result.pipelineData,
        hitCount: spec.cacheHit ? 14 : 2,
        expiresAt: new Date(now + 24 * 3600 * 1000),
      })
      .onConflictDoNothing();
  }

  // 6. Seed Feedback Reports (False Positives / False Negatives Loop)
  await db.insert(feedbackReports).values([
    {
      scanId: insertedScans[9].id, // t.co shortened link
      reportType: "false_positive",
      expectedVerdict: "safe",
      reportedBy: "@j_martinez (Campus Hackers Club)",
      notes:
        "This t.co link redirected to an official university scholarship portal that uses a new tracking redirector. Please review for allowlist.",
      status: "pending",
      reviewedBy: null,
    },
    {
      scanId: insertedScans[13].id, // promo-student-rewards.xyz
      reportType: "false_negative",
      expectedVerdict: "malicious",
      reportedBy: "Maya Chen (SOC Analyst)",
      notes:
        "Was only scored Suspicious (warned), but manual inspection showed a second-stage credential form after clicking Continue. Escalate to Malicious training set.",
      status: "queued_for_retrain",
      reviewedBy: "Alex Rivera",
    },
    {
      scanId: insertedScans[3].id, // github deep path
      reportType: "false_positive",
      expectedVerdict: "safe",
      reportedBy: "sarah.lin (Acme Eng)",
      notes:
        "Confirming v2.4 fixed deep-path GitHub false positives from v2.1 dataset path bias.",
      status: "approved",
      reviewedBy: "Alex Rivera",
    },
    {
      scanId: insertedScans[7].id, // micros0ft-auth.top
      reportType: "false_negative",
      expectedVerdict: "malicious",
      reportedBy: "Slack SecOps Bot",
      notes:
        "Group threshold was 80 so message was warned instead of deleted. Verified AiTM kit — added to next XGBoost retrain batch.",
      status: "pending",
      reviewedBy: null,
    },
  ]);

  // 7. Seed Live Bot Chat Simulator History for Telegram, Discord, Slack
  await db.insert(botMessages).values([
    // Telegram: CS Engineering 2026
    {
      groupId: tgGroup.id,
      senderName: "@priya_dev",
      senderRole: "member",
      content:
        "Hey everyone, here is the Python urllib parsing doc for Homework 4: https://docs.python.org/3/library/urllib.parse.html#url-parsing",
      isDeleted: false,
      scanId: insertedScans[15].id,
      botMetadata: {
        verdict: "safe",
        riskScore: insertedScans[15].riskScore,
        actionTaken: "allowed",
        latencyMs: 16,
        cacheHit: true,
      },
      createdAt: new Date(now - 35 * 60 * 1000),
    },
    {
      groupId: tgGroup.id,
      senderName: "@crypto_promo99",
      senderRole: "member",
      content:
        "Urgent: your PayPal student grant account suspended! Verify within 24 hours at hxxp://p\u0430ypal-verify[.]tk/account/login?session=89f12",
      isDeleted: true,
      scanId: insertedScans[0].id,
      botMetadata: {
        verdict: "malicious",
        riskScore: insertedScans[0].riskScore,
        actionTaken: "deleted",
        normalizedUrl: insertedScans[0].normalizedUrl,
      },
      createdAt: new Date(now - 12 * 60 * 1000),
    },
    {
      groupId: tgGroup.id,
      senderName: "LinkGuard Bot",
      senderRole: "bot",
      content: `Malicious link removed from @crypto_promo99. Risk Score: ${insertedScans[0].riskScore}/100. Reason: ${insertedScans[0].explanation}`,
      isDeleted: false,
      scanId: insertedScans[0].id,
      botMetadata: {
        verdict: "malicious",
        riskScore: insertedScans[0].riskScore,
        explanation: insertedScans[0].explanation,
        actionTaken: "deleted",
        normalizedUrl: insertedScans[0].normalizedUrl,
        latencyMs: insertedScans[0].latencyMs,
        cacheHit: false,
      },
      createdAt: new Date(now - 11.8 * 60 * 1000),
    },
    // Discord: DeFi Builders Guild
    {
      groupId: discordGroup.id,
      senderName: "airdrop_mod#4821",
      senderRole: "member",
      content:
        "You won 4,500 governance tokens! Claim your airdrop now, limited time connect wallet: https://metamask-airdrop-claim.xyz/connect-wallet?ref=defi",
      isDeleted: true,
      scanId: insertedScans[1].id,
      botMetadata: {
        verdict: "malicious",
        riskScore: insertedScans[1].riskScore,
        actionTaken: "muted",
      },
      createdAt: new Date(now - 18 * 60 * 1000),
    },
    {
      groupId: discordGroup.id,
      senderName: "LinkGuard Bot",
      senderRole: "bot",
      content: `Malicious Web3 drainer blocked & sender muted (15m). Risk Score: ${insertedScans[1].riskScore}/100. Reason: ${insertedScans[1].explanation}`,
      isDeleted: false,
      scanId: insertedScans[1].id,
      botMetadata: {
        verdict: "malicious",
        riskScore: insertedScans[1].riskScore,
        explanation: insertedScans[1].explanation,
        actionTaken: "muted",
        normalizedUrl: insertedScans[1].normalizedUrl,
        latencyMs: insertedScans[1].latencyMs,
        cacheHit: false,
      },
      createdAt: new Date(now - 17.9 * 60 * 1000),
    },
    // Slack: Acme Security & Eng
    {
      groupId: slackGroup.id,
      senderName: "sarah.lin",
      senderRole: "member",
      content:
        "/scan https://github.com/vercel/next.js/blob/canary/packages/next/src/server/app-render.tsx",
      isDeleted: false,
      scanId: insertedScans[3].id,
      botMetadata: { isCommand: true },
      createdAt: new Date(now - 31 * 60 * 1000),
    },
    {
      groupId: slackGroup.id,
      senderName: "LinkGuard Bot",
      senderRole: "bot",
      content: `Manual /scan verdict: SAFE (${insertedScans[3].riskScore}/100, 16ms cache hit). ${insertedScans[3].explanation}`,
      isDeleted: false,
      scanId: insertedScans[3].id,
      botMetadata: {
        verdict: "safe",
        riskScore: insertedScans[3].riskScore,
        explanation: insertedScans[3].explanation,
        actionTaken: "allowed",
        normalizedUrl: insertedScans[3].normalizedUrl,
        latencyMs: 16,
        cacheHit: true,
        isCommand: true,
      },
      createdAt: new Date(now - 30.9 * 60 * 1000),
    },
  ]);

  // 8. Seed Time-Split Model Evaluation Snapshots (showing progression & concept drift handling)
  await db.insert(modelEvaluations).values([
    {
      modelVersion: "v2.1 (Lexical XGBoost Baseline)",
      datasetSplit: "Time-Split T-90d (PhiUSIIL + Tranco Homepages)",
      precisionAtLowFpr: 0.912,
      falsePositiveRate: 0.0082,
      recall: 0.841,
      rocAuc: 0.968,
      prAuc: 0.941,
      gsbRecallOnFresh: 0.645,
      medianLatencyMs: 92,
      p95LatencyMs: 210,
      p99LatencyMs: 390,
      confusionMatrix: { tp: 2102, fp: 82, tn: 9918, fn: 398 },
      evaluatedAt: new Date(now - 75 * 86400 * 1000),
    },
    {
      modelVersion: "v2.2 (+ Realistic Benign Paths & Domain Split)",
      datasetSplit: "Time+Domain Split T-60d (Zero Leakage)",
      precisionAtLowFpr: 0.946,
      falsePositiveRate: 0.0044,
      recall: 0.889,
      rocAuc: 0.982,
      prAuc: 0.964,
      gsbRecallOnFresh: 0.661,
      medianLatencyMs: 144,
      p95LatencyMs: 495,
      p99LatencyMs: 1120,
      confusionMatrix: { tp: 2223, fp: 44, tn: 9956, fn: 277 },
      evaluatedAt: new Date(now - 45 * 86400 * 1000),
    },
    {
      modelVersion: "v2.3 (+ Playwright Sandbox + RDAP/SSL Features)",
      datasetSplit: "Time+Domain Split T-30d (Fresh OpenPhish/URLhaus)",
      precisionAtLowFpr: 0.963,
      falsePositiveRate: 0.0033,
      recall: 0.928,
      rocAuc: 0.991,
      prAuc: 0.979,
      gsbRecallOnFresh: 0.674,
      medianLatencyMs: 184,
      p95LatencyMs: 685,
      p99LatencyMs: 1510,
      confusionMatrix: { tp: 2320, fp: 33, tn: 9967, fn: 180 },
      evaluatedAt: new Date(now - 20 * 86400 * 1000),
    },
    {
      modelVersion: "v2.4 (XGBoost + CharCNN Ensemble + Feedback Retrain)",
      datasetSplit: "Time+Domain Split Current (PhiUSIIL + Fresh Feeds + Tranco+Paths)",
      precisionAtLowFpr: 0.974,
      falsePositiveRate: 0.0028,
      recall: 0.946,
      rocAuc: 0.995,
      prAuc: 0.988,
      gsbRecallOnFresh: 0.682,
      medianLatencyMs: 176,
      p95LatencyMs: 640,
      p99LatencyMs: 1420,
      confusionMatrix: { tp: 2365, fp: 28, tn: 9972, fn: 135 },
      evaluatedAt: new Date(now - 2 * 86400 * 1000),
    },
  ]);
}
