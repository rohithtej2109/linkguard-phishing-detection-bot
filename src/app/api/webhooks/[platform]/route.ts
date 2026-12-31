import crypto from "crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { botMessages, groups } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import {
  extractUrlFromText,
  extractUrlsFromText,
} from "@/lib/detection-engine";
import { executeAndPersistScan } from "@/lib/scan-service";

export const dynamic = "force-dynamic";

type SupportedPlatform = "telegram" | "discord" | "slack";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyWebhookAuth(
  platform: SupportedPlatform,
  request: Request,
  rawBody: string
): { ok: boolean; status: number; error?: string } {
  const sharedSecret = process.env.LINKGUARD_WEBHOOK_SECRET?.trim();

  if (platform === "telegram") {
    const secret =
      process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || sharedSecret;
    if (!secret) {
      return {
        ok: false,
        status: 503,
        error: "TELEGRAM_WEBHOOK_SECRET or LINKGUARD_WEBHOOK_SECRET not configured",
      };
    }
    const headerToken =
      request.headers.get("x-telegram-bot-api-secret-token")?.trim() ?? "";
    if (!headerToken || !safeCompare(headerToken, secret)) {
      return { ok: false, status: 401, error: "Invalid Telegram webhook secret" };
    }
    return { ok: true, status: 200 };
  }

  if (platform === "slack") {
    const signingSecret = process.env.SLACK_SIGNING_SECRET?.trim();
    if (signingSecret) {
      const timestamp = request.headers.get("x-slack-request-timestamp")?.trim();
      const signature = request.headers.get("x-slack-signature")?.trim();
      if (!timestamp || !signature) {
        return { ok: false, status: 401, error: "Missing Slack signature headers" };
      }
      const tsNum = Number(timestamp);
      if (
        !Number.isFinite(tsNum) ||
        Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300
      ) {
        return { ok: false, status: 401, error: "Stale Slack request timestamp" };
      }
      const expected =
        "v0=" +
        crypto
          .createHmac("sha256", signingSecret)
          .update(`v0:${timestamp}:${rawBody}`)
          .digest("hex");
      if (!safeCompare(signature, expected)) {
        return { ok: false, status: 401, error: "Invalid Slack signature" };
      }
      return { ok: true, status: 200 };
    }

    if (!sharedSecret) {
      return {
        ok: false,
        status: 503,
        error: "SLACK_SIGNING_SECRET or LINKGUARD_WEBHOOK_SECRET not configured",
      };
    }
    const token =
      request.headers.get("x-linkguard-webhook-secret")?.trim() ?? "";
    if (!token || !safeCompare(token, sharedSecret)) {
      return { ok: false, status: 401, error: "Invalid webhook secret" };
    }
    return { ok: true, status: 200 };
  }

  // Discord / generic bot relay
  const secret = process.env.DISCORD_WEBHOOK_SECRET?.trim() || sharedSecret;
  if (!secret) {
    return {
      ok: false,
      status: 503,
      error: "DISCORD_WEBHOOK_SECRET or LINKGUARD_WEBHOOK_SECRET not configured",
    };
  }
  const bearer = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
    .trim();
  const headerSecret =
    request.headers.get("x-linkguard-webhook-secret")?.trim() || bearer || "";
  if (!headerSecret || !safeCompare(headerSecret, secret)) {
    return { ok: false, status: 401, error: "Invalid Discord webhook secret" };
  }
  return { ok: true, status: 200 };
}

interface NormalizedWebhookMessage {
  externalId: string;
  senderName: string;
  content: string;
}

function parseWebhookPayload(
  platform: SupportedPlatform,
  body: Record<string, unknown>
): NormalizedWebhookMessage | null {
  if (platform === "telegram") {
    const msg = (body.message ?? body.edited_message) as
      | Record<string, unknown>
      | undefined;
    if (!msg) return null;
    const chat = msg.chat as Record<string, unknown> | undefined;
    const from = msg.from as Record<string, unknown> | undefined;
    const text = typeof msg.text === "string" ? msg.text : typeof msg.caption === "string" ? msg.caption : "";
    const externalId =
      (typeof chat?.username === "string" && `@${chat.username}`) ||
      (chat?.id !== undefined ? String(chat.id) : "");
    const senderName =
      (typeof from?.username === "string" && `@${from.username}`) ||
      (typeof from?.first_name === "string" ? from.first_name : "TelegramUser");
    if (!externalId || !text.trim()) return null;
    return { externalId, senderName, content: text.trim() };
  }

  if (platform === "slack") {
    const event = body.event as Record<string, unknown> | undefined;
    if (!event || event.bot_id) return null;
    const text = typeof event.text === "string" ? event.text.trim() : "";
    const externalId = typeof event.channel === "string" ? event.channel : "";
    const senderName =
      typeof event.user === "string" ? event.user : "SlackUser";
    if (!externalId || !text) return null;
    return { externalId, senderName, content: text };
  }

  // Discord (or normalized gateway payload)
  const author = body.author as Record<string, unknown> | undefined;
  if (author?.bot === true) return null;
  const content =
    typeof body.content === "string" ? body.content.trim() : "";
  const externalId =
    (typeof body.externalId === "string" && body.externalId) ||
    (typeof body.channel_id === "string" && body.channel_id) ||
    (typeof body.guild_id === "string" && body.guild_id) ||
    "";
  const senderName =
    (typeof body.senderName === "string" && body.senderName) ||
    (typeof author?.username === "string" && author.username) ||
    "DiscordUser";
  if (!externalId || !content) return null;
  return { externalId, senderName, content };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ platform: string }> }
) {
  try {
    await ensureSeeded();

    const { platform: rawPlatform } = await context.params;
    if (
      rawPlatform !== "telegram" &&
      rawPlatform !== "discord" &&
      rawPlatform !== "slack"
    ) {
      return NextResponse.json(
        { error: "Unsupported webhook platform" },
        { status: 400 }
      );
    }
    const platform: SupportedPlatform = rawPlatform;

    const rawBody = await request.text();
    const auth = verifyWebhookAuth(platform, request, rawBody);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    // Slack Events API URL verification challenge
    if (platform === "slack" && body.type === "url_verification") {
      return NextResponse.json({ challenge: body.challenge });
    }

    const normalized = parseWebhookPayload(platform, body);
    if (!normalized) {
      return NextResponse.json({ ok: true, ignored: true, reason: "No actionable message" });
    }

    const groupRows = await db
      .select()
      .from(groups)
      .where(
        and(
          eq(groups.platform, platform),
          eq(groups.externalId, normalized.externalId)
        )
      )
      .limit(1);
    const group = groupRows[0];

    if (!group) {
      return NextResponse.json(
        { error: `No connected ${platform} group for externalId '${normalized.externalId}'` },
        { status: 404 }
      );
    }

    const isSlashScan = /^\/scan\s+/i.test(normalized.content);
    if (!group.botActive && !isSlashScan) {
      return NextResponse.json({ ok: true, ignored: true, reason: "Bot paused in group" });
    }

    const multiUrls = extractUrlsFromText(normalized.content);
    const fallbackUrl =
      multiUrls.length === 0 ? extractUrlFromText(normalized.content) : null;
    const extractedUrls = multiUrls.length
      ? multiUrls
      : fallbackUrl
      ? [fallbackUrl]
      : [];

    if (extractedUrls.length === 0) {
      return NextResponse.json({ ok: true, ignored: true, reason: "No URLs detected" });
    }

    const scansForMessage = [];
    for (const target of extractedUrls.slice(0, 5)) {
      const { scan } = await executeAndPersistScan({
        rawInput: target,
        messageContext:
          isSlashScan || extractedUrls.length > 1 ? "" : normalized.content,
        source: platform,
        groupId: group.id,
        submittedBy: normalized.senderName,
      });
      scansForMessage.push(scan);
    }

    const severityRank: Record<string, number> = {
      malicious: 3,
      suspicious: 2,
      safe: 1,
    };
    const worstScan = scansForMessage.reduce((worst, current) =>
      (severityRank[current.verdict] ?? 0) >
        (severityRank[worst.verdict] ?? 0) ||
      (current.verdict === worst.verdict && current.riskScore > worst.riskScore)
        ? current
        : worst
    );

    const shouldDeleteMessage =
      !isSlashScan &&
      (worstScan.actionTaken === "deleted" ||
        worstScan.actionTaken === "muted" ||
        worstScan.ssrfBlocked);

    await db.insert(botMessages).values({
      groupId: group.id,
      senderName: normalized.senderName,
      senderRole: "member",
      content: normalized.content,
      isDeleted: shouldDeleteMessage,
      scanId: worstScan.id,
      botMetadata: {
        verdict: worstScan.verdict as "safe" | "suspicious" | "malicious",
        riskScore: worstScan.riskScore,
        actionTaken: worstScan.actionTaken as
          | "allowed"
          | "warned"
          | "deleted"
          | "muted"
          | "blocked",
        normalizedUrl: worstScan.normalizedUrl,
        isCommand: isSlashScan,
      },
    });

    let replyText: string | null = null;
    if (isSlashScan || worstScan.verdict !== "safe" || worstScan.ssrfBlocked) {
      replyText = isSlashScan
        ? `Manual /scan verdict: ${worstScan.verdict.toUpperCase()} (${worstScan.riskScore}/100). ${worstScan.explanation}`
        : `LinkGuard (${worstScan.actionTaken.toUpperCase()}): ${worstScan.verdict.toUpperCase()} (${worstScan.riskScore}/100) — ${worstScan.explanation}`;

      await db.insert(botMessages).values({
        groupId: group.id,
        senderName: "LinkGuard Bot",
        senderRole: "bot",
        content: replyText,
        isDeleted: false,
        scanId: worstScan.id,
        botMetadata: {
          verdict: worstScan.verdict as "safe" | "suspicious" | "malicious",
          riskScore: worstScan.riskScore,
          explanation: worstScan.explanation,
          actionTaken: worstScan.actionTaken as
            | "allowed"
            | "warned"
            | "deleted"
            | "muted"
            | "blocked",
          normalizedUrl: worstScan.normalizedUrl,
          latencyMs: worstScan.latencyMs,
          cacheHit: worstScan.cacheHit,
          isCommand: isSlashScan,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      groupId: group.id,
      verdict: worstScan.verdict,
      riskScore: worstScan.riskScore,
      actionTaken: worstScan.actionTaken,
      shouldDeleteMessage,
      replyText,
      scansCount: scansForMessage.length,
    });
  } catch (err) {
    console.error("POST /api/webhooks/[platform] error:", err);
    return NextResponse.json(
      { error: "Failed to process webhook" },
      { status: 500 }
    );
  }
}
