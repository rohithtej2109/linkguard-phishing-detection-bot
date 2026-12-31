import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { botMessages, groups } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed";
import { getSessionUser } from "@/lib/auth";
import {
  extractUrlFromText,
  extractUrlsFromText,
} from "@/lib/detection-engine";
import { executeAndPersistScan } from "@/lib/scan-service";

export const dynamic = "force-dynamic";

const postBotMessageSchema = z.object({
  groupId: z.number().int().positive(),
  senderName: z.string().min(1).max(60).optional(),
  content: z.string().min(1, "Message cannot be empty").max(1500),
});

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const groupId = Number(searchParams.get("groupId"));
    if (!Number.isInteger(groupId) || groupId <= 0) {
      return NextResponse.json({ error: "Valid groupId required" }, { status: 400 });
    }

    const messages = await db
      .select()
      .from(botMessages)
      .where(eq(botMessages.groupId, groupId))
      .orderBy(asc(botMessages.createdAt));

    return NextResponse.json({ messages });
  } catch (err) {
    console.error("GET /api/bot/messages error:", err);
    return NextResponse.json(
      { error: "Failed to load group messages" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = postBotMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message" },
        { status: 400 }
      );
    }

    const groupRows = await db
      .select()
      .from(groups)
      .where(eq(groups.id, parsed.data.groupId))
      .limit(1);
    const group = groupRows[0];
    if (!group) {
      return NextResponse.json({ error: "Group not found" }, { status: 404 });
    }

    const content = parsed.data.content.trim();
    const senderName =
      parsed.data.senderName?.trim() ||
      (group.platform === "telegram"
        ? `@${user.name.toLowerCase().replace(/\s+/g, "_")}`
        : user.name);

    const isSlashScan = /^\/scan\s+/i.test(content);
    const multiUrls = extractUrlsFromText(content);
    const fallbackUrl = multiUrls.length === 0 ? extractUrlFromText(content) : null;
    const extractedUrls: string[] = multiUrls.length
      ? multiUrls
      : fallbackUrl
      ? [fallbackUrl]
      : [];
    const extractedUrl = extractedUrls[0] ?? null;

    // If no URL found in message, just post normal chat message
    if (!extractedUrl) {
      const [userMsg] = await db
        .insert(botMessages)
        .values({
          groupId: group.id,
          senderName,
          senderRole: "member",
          content,
          isDeleted: false,
        })
        .returning();

      return NextResponse.json(
        { userMessage: userMsg, botReply: null, scan: null },
        { status: 201 }
      );
    }

    // If bot is paused in this group and not an explicit /scan command
    if (!group.botActive && !isSlashScan) {
      const [userMsg] = await db
        .insert(botMessages)
        .values({
          groupId: group.id,
          senderName,
          senderRole: "member",
          content,
          isDeleted: false,
        })
        .returning();
      return NextResponse.json(
        { userMessage: userMsg, botReply: null, scan: null },
        { status: 201 }
      );
    }

    // Every link in the post is scanned; enforcement follows the worst verdict.
    const scansForMessage = [];
    for (const target of extractedUrls.slice(0, 5)) {
      const { scan: linkScan } = await executeAndPersistScan({
        rawInput: target,
        // Only attach message copy when a single link is present, so per-link
        // cache lookups are not defeated on multi-link posts.
        messageContext: isSlashScan || extractedUrls.length > 1 ? "" : content,
        source: group.platform as "telegram" | "discord" | "slack",
        groupId: group.id,
        submittedBy: senderName,
      });
      scansForMessage.push(linkScan);
    }

    const severityRank: Record<string, number> = {
      malicious: 3,
      suspicious: 2,
      safe: 1,
    };
    const scan = scansForMessage.reduce((worst, current) =>
      (severityRank[current.verdict] ?? 0) >
        (severityRank[worst.verdict] ?? 0) ||
      (current.verdict === worst.verdict && current.riskScore > worst.riskScore)
        ? current
        : worst
    );
    const flaggedLinks = scansForMessage.filter(
      (s) => s.verdict !== "safe" || s.ssrfBlocked
    );
    const linkSummary =
      scansForMessage.length > 1
        ? ` ${scansForMessage.length} links scanned, ${flaggedLinks.length} flagged: ` +
          scansForMessage
            .map((s) => `${s.domain} (${s.riskScore}/100 ${s.verdict})`)
            .join("; ") +
          "."
        : "";

    const shouldDeleteMessage =
      !isSlashScan &&
      (scan.actionTaken === "deleted" ||
        scan.actionTaken === "muted" ||
        scan.ssrfBlocked);

    const [userMsg] = await db
      .insert(botMessages)
      .values({
        groupId: group.id,
        senderName,
        senderRole: "member",
        content,
        isDeleted: shouldDeleteMessage,
        scanId: scan.id,
        botMetadata: {
          verdict: scan.verdict as "safe" | "suspicious" | "malicious",
          riskScore: scan.riskScore,
          actionTaken: scan.actionTaken as
            | "allowed"
            | "warned"
            | "deleted"
            | "muted"
            | "blocked",
          normalizedUrl: scan.normalizedUrl,
          isCommand: isSlashScan,
        },
      })
      .returning();

    // Bot replies for /scan commands OR any suspicious/malicious/SSRF link
    let botReply: typeof botMessages.$inferSelect | null = null;
    if (isSlashScan || scan.verdict !== "safe" || scan.ssrfBlocked) {
      let replyText = "";
      if (isSlashScan) {
        replyText = `Manual /scan verdict: ${scan.verdict.toUpperCase()} (${scan.riskScore}/100, ${scan.latencyMs}ms${scan.cacheHit ? " cache hit" : ""}). ${scan.explanation}${linkSummary}`;
      } else if (scan.ssrfBlocked) {
        replyText = `SSRF Guard blocked private/internal target posted by ${senderName}. Risk Score: ${scan.riskScore}/100. Reason: ${scan.explanation}`;
      } else if (scan.actionTaken === "deleted") {
        replyText = `Malicious link removed from ${senderName}. Risk Score: ${scan.riskScore}/100. Reason: ${scan.explanation}${linkSummary}`;
      } else if (scan.actionTaken === "muted") {
        replyText = `Malicious link removed & ${senderName} muted (15m). Risk Score: ${scan.riskScore}/100. Reason: ${scan.explanation}${linkSummary}`;
      } else {
        replyText = `Warning: Suspicious link detected from ${senderName} (Risk ${scan.riskScore}/100). Exercise caution. Reason: ${scan.explanation}${linkSummary}`;
      }

      const [insertedReply] = await db
        .insert(botMessages)
        .values({
          groupId: group.id,
          senderName: "LinkGuard Bot",
          senderRole: "bot",
          content: replyText,
          isDeleted: false,
          scanId: scan.id,
          botMetadata: {
            verdict: scan.verdict as "safe" | "suspicious" | "malicious",
            riskScore: scan.riskScore,
            explanation: scan.explanation,
            actionTaken: scan.actionTaken as
              | "allowed"
              | "warned"
              | "deleted"
              | "muted"
              | "blocked",
            normalizedUrl: scan.normalizedUrl,
            latencyMs: scan.latencyMs,
            cacheHit: scan.cacheHit,
            isCommand: isSlashScan,
          },
        })
        .returning();
      botReply = insertedReply;
    }

    return NextResponse.json(
      { userMessage: userMsg, botReply, scan },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/bot/messages error:", err);
    return NextResponse.json(
      { error: "Failed to process bot message" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const groupId = Number(searchParams.get("groupId"));
    if (!Number.isInteger(groupId) || groupId <= 0) {
      return NextResponse.json({ error: "Valid groupId required" }, { status: 400 });
    }
    await db.delete(botMessages).where(eq(botMessages.groupId, groupId));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/bot/messages error:", err);
    return NextResponse.json({ error: "Failed to clear messages" }, { status: 500 });
  }
}
