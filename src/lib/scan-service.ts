import { db } from "@/db";
import {
  scans,
  policyRules,
  urlCache,
  campaigns,
  groups,
} from "@/db/schema";
import { eq, or, isNull, and, gt, sql } from "drizzle-orm";
import {
  runDetectionPipeline,
  extractUrlFromText,
  type PolicyRuleMatch,
} from "./detection-engine";
import { queryLiveThreatIntel } from "./threat-intel";

export interface ExecuteScanInput {
  rawInput: string;
  messageContext?: string;
  source?: "manual" | "telegram" | "discord" | "slack" | "api";
  groupId?: number | null;
  submittedBy?: string;
  bypassCache?: boolean;
}

export async function executeAndPersistScan(input: ExecuteScanInput) {
  const {
    rawInput,
    messageContext = "",
    source = "manual",
    groupId = null,
    submittedBy = "Analyst",
    bypassCache = false,
  } = input;

  // Fetch group configuration if provided
  let groupConfig: typeof groups.$inferSelect | null = null;
  if (groupId) {
    const gRows = await db
      .select()
      .from(groups)
      .where(eq(groups.id, groupId))
      .limit(1);
    groupConfig = gRows[0] ?? null;
  }

  // Load applicable policy rules (global + matching group)
  const ruleRows = await db
    .select()
    .from(policyRules)
    .where(
      groupId
        ? or(eq(policyRules.scope, "global"), eq(policyRules.groupId, groupId))
        : eq(policyRules.scope, "global")
    );

  const formattedRules: PolicyRuleMatch[] = ruleRows.map((r) => ({
    id: r.id,
    pattern: r.pattern,
    ruleType: r.ruleType as "allow" | "block",
    matchType: r.matchType,
    scope: r.scope,
    groupId: r.groupId,
    reason: r.reason,
  }));

  const warnThreshold = groupConfig?.warnThreshold ?? 40;
  const blockThreshold = groupConfig?.blockThreshold ?? 75;

  // Run Layer 1 normalization fast to check urlCache
  const extracted = extractUrlFromText(rawInput) ?? rawInput.trim().replace(/^\/scan\s+/i, "");
  let candidateNormalized = extracted
    .replace(/^hxxp/i, "http")
    .replace(/\[:\]/g, ":")
    .replace(/\[\.\]/g, ".")
    .replace(/\(\.\)/g, ".")
    .replace(/\[dot\]/gi, ".");
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidateNormalized)) {
    candidateNormalized = `https://${candidateNormalized}`;
  }
  try {
    candidateNormalized = new URL(candidateNormalized).href;
  } catch {
    // fallback handled inside pipeline
  }

  let cacheHit = false;
  let cachedEntry: typeof urlCache.$inferSelect | null = null;

  if (!bypassCache && !messageContext) {
    const cacheRows = await db
      .select()
      .from(urlCache)
      .where(
        and(
          eq(urlCache.normalizedUrl, candidateNormalized),
          gt(urlCache.expiresAt, new Date())
        )
      )
      .limit(1);
    cachedEntry = cacheRows[0] ?? null;
  }

  const pipelineOutput = runDetectionPipeline({
    rawInput,
    messageContext,
    enableSandbox: groupConfig?.enableSandbox ?? true,
    autoExpandShorteners: groupConfig?.autoExpandShorteners ?? true,
    enableMessageNlp: groupConfig?.enableMessageNlp ?? true,
    warnThreshold,
    blockThreshold,
    policyRules: formattedRules,
  });

  // Also check cache using the final expanded normalized URL if shortener expanded
  if (!cachedEntry && !bypassCache && !messageContext) {
    const cacheRows = await db
      .select()
      .from(urlCache)
      .where(
        and(
          eq(urlCache.normalizedUrl, pipelineOutput.normalizedUrl),
          gt(urlCache.expiresAt, new Date())
        )
      )
      .limit(1);
    cachedEntry = cacheRows[0] ?? null;
  }

  // Only treat as cache hit if policy override didn't change verdict
  const policyOverride = pipelineOutput.pipelineData.layer3_threatIntel.policyOverride;
  if (cachedEntry && !policyOverride) {
    cacheHit = true;
    await db
      .update(urlCache)
      .set({ hitCount: sql`${urlCache.hitCount} + 1` })
      .where(eq(urlCache.id, cachedEntry.id));
  }

  // Merge live threat-intel API results when configured and not cached/blocked/overridden
  if (!cacheHit && !pipelineOutput.ssrfBlocked && !policyOverride) {
    const liveIntel = await queryLiveThreatIntel(pipelineOutput.normalizedUrl);
    if (liveIntel.size > 0) {
      const mergedEngines = pipelineOutput.pipelineData.layer3_threatIntel.engines.map(
        (eng) => liveIntel.get(eng.engine) ?? eng
      );
      const flaggedCount = mergedEngines.filter(
        (e) => e.status !== "clean"
      ).length;
      const liveMaliciousHits = [...liveIntel.values()].filter(
        (e) => e.status === "malicious"
      );
      const liveSuspiciousHits = [...liveIntel.values()].filter(
        (e) => e.status === "suspicious"
      );

      pipelineOutput.pipelineData.layer3_threatIntel.engines = mergedEngines;
      pipelineOutput.pipelineData.layer3_threatIntel.flaggedCount = flaggedCount;

      if (liveMaliciousHits.length > 0) {
        pipelineOutput.riskScore = Math.max(pipelineOutput.riskScore, 88);
        pipelineOutput.verdict = "malicious";
        pipelineOutput.explanation = `${pipelineOutput.explanation} Live threat-intel match: ${liveMaliciousHits.map((e) => e.engine).join(", ")}.`;
      } else if (
        liveSuspiciousHits.length > 0 &&
        pipelineOutput.verdict === "safe"
      ) {
        pipelineOutput.riskScore = Math.max(
          pipelineOutput.riskScore,
          warnThreshold
        );
        pipelineOutput.verdict = "suspicious";
        pipelineOutput.explanation = `${pipelineOutput.explanation} Live threat-intel flag: ${liveSuspiciousHits.map((e) => e.engine).join(", ")}.`;
      }
    }
  }

  // Increment hit count on matched policy rule
  if (policyOverride) {
    await db
      .update(policyRules)
      .set({ hitCount: sql`${policyRules.hitCount} + 1` })
      .where(eq(policyRules.id, policyOverride.ruleId));
  }

  // Auto-correlate with existing phishing campaigns if suspicious/malicious
  let matchedCampaignId: number | null = null;
  if (pipelineOutput.verdict !== "safe") {
    const allCampaigns = await db.select().from(campaigns);
    const matched = allCampaigns.find(
      (c) =>
        (pipelineOutput.matchedCampaignBrand &&
          c.targetedBrand.toLowerCase() ===
            pipelineOutput.matchedCampaignBrand.toLowerCase()) ||
        c.sharedIp === pipelineOutput.pipelineData.layer4_hostDomain.ipAddress
    );
    if (matched) {
      matchedCampaignId = matched.id;
      await db
        .update(campaigns)
        .set({
          linkedScanCount: sql`${campaigns.linkedScanCount} + 1`,
          lastSeenAt: new Date(),
        })
        .where(eq(campaigns.id, matched.id));
    }
  }

  // Determine bot action taken based on group settings
  let actionTaken: "allowed" | "warned" | "deleted" | "muted" | "blocked" = "allowed";
  if (pipelineOutput.ssrfBlocked) {
    actionTaken = "blocked";
  } else if (pipelineOutput.verdict === "malicious") {
    if (groupConfig) {
      actionTaken =
        groupConfig.actionMode === "delete"
          ? "deleted"
          : groupConfig.actionMode === "mute"
          ? "muted"
          : "warned";
    } else {
      actionTaken = "blocked";
    }
  } else if (pipelineOutput.verdict === "suspicious") {
    actionTaken = "warned";
  }

  const effectiveLatencyMs = cacheHit
    ? 12 + (pipelineOutput.normalizedUrl.length % 15)
    : pipelineOutput.latencyMs;

  const finalVerdict =
    cacheHit && cachedEntry && !policyOverride
      ? (cachedEntry.verdict as "safe" | "suspicious" | "malicious")
      : pipelineOutput.verdict;
  const finalRiskScore =
    cacheHit && cachedEntry && !policyOverride
      ? cachedEntry.riskScore
      : pipelineOutput.riskScore;
  const finalExplanation =
    cacheHit && cachedEntry && !policyOverride
      ? cachedEntry.explanation
      : pipelineOutput.explanation;
  const finalPipelineData =
    cacheHit && cachedEntry && !policyOverride
      ? cachedEntry.pipelineData
      : pipelineOutput.pipelineData;

  const [insertedScan] = await db
    .insert(scans)
    .values({
      rawInput,
      normalizedUrl: pipelineOutput.normalizedUrl,
      domain: pipelineOutput.domain,
      source,
      groupId,
      campaignId: matchedCampaignId,
      submittedBy,
      verdict: finalVerdict,
      riskScore: finalRiskScore,
      actionTaken,
      explanation: finalExplanation,
      latencyMs: effectiveLatencyMs,
      cacheHit,
      ssrfBlocked: pipelineOutput.ssrfBlocked,
      pipelineData: finalPipelineData,
    })
    .returning();

  // Upsert URL Cache if fresh
  if (!cacheHit) {
    await db
      .insert(urlCache)
      .values({
        normalizedUrl: pipelineOutput.normalizedUrl,
        verdict: finalVerdict,
        riskScore: finalRiskScore,
        explanation: finalExplanation,
        pipelineData: finalPipelineData,
        hitCount: 1,
        expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
      })
      .onConflictDoUpdate({
        target: urlCache.normalizedUrl,
        set: {
          verdict: finalVerdict,
          riskScore: finalRiskScore,
          explanation: finalExplanation,
          pipelineData: finalPipelineData,
          hitCount: sql`${urlCache.hitCount} + 1`,
          expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
        },
      });
  }

  // Update group stats
  if (groupConfig) {
    const isThreat = finalVerdict === "malicious" || pipelineOutput.ssrfBlocked;
    await db
      .update(groups)
      .set({
        totalScanned: sql`${groups.totalScanned} + 1`,
        threatsBlocked: isThreat
          ? sql`${groups.threatsBlocked} + 1`
          : groups.threatsBlocked,
        updatedAt: new Date(),
      })
      .where(eq(groups.id, groupConfig.id));
  }

  return {
    scan: insertedScan,
    groupConfig,
    cacheHit,
  };
}
