import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { groups } from "@/db/schema";
import { desc } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const createGroupSchema = z.object({
  name: z.string().min(2, "Group name is required").max(80),
  platform: z.enum(["telegram", "discord", "slack"]),
  externalId: z.string().min(2, "Channel/Guild ID is required").max(80),
  memberCount: z.number().int().min(1).max(1000000).optional(),
  warnThreshold: z.number().int().min(10).max(90).optional(),
  blockThreshold: z.number().int().min(20).max(100).optional(),
  actionMode: z.enum(["warn", "delete", "mute"]).optional(),
  autoExpandShorteners: z.boolean().optional(),
  enableSandbox: z.boolean().optional(),
  enableMessageNlp: z.boolean().optional(),
});

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = await db
      .select()
      .from(groups)
      .orderBy(desc(groups.createdAt));

    return NextResponse.json({ groups: rows });
  } catch (err) {
    console.error("GET /api/groups error:", err);
    return NextResponse.json(
      { error: "Failed to load connected groups" },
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
    const parsed = createGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid group configuration" },
        { status: 400 }
      );
    }

    const warn = parsed.data.warnThreshold ?? 40;
    const block = Math.max(warn + 10, parsed.data.blockThreshold ?? 75);

    const [created] = await db
      .insert(groups)
      .values({
        name: parsed.data.name.trim(),
        platform: parsed.data.platform,
        externalId: parsed.data.externalId.trim(),
        memberCount: parsed.data.memberCount ?? 150,
        warnThreshold: warn,
        blockThreshold: Math.min(99, block),
        actionMode: parsed.data.actionMode ?? "warn",
        autoExpandShorteners: parsed.data.autoExpandShorteners ?? true,
        enableSandbox: parsed.data.enableSandbox ?? true,
        enableMessageNlp: parsed.data.enableMessageNlp ?? true,
        botActive: true,
        totalScanned: 0,
        threatsBlocked: 0,
      })
      .returning();

    return NextResponse.json({ group: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/groups error:", err);
    return NextResponse.json(
      { error: "Failed to connect group" },
      { status: 500 }
    );
  }
}
