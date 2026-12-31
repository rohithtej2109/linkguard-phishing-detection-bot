import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { groups } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser, hasRole } from "@/lib/auth";

const updateGroupSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  platform: z.enum(["telegram", "discord", "slack"]).optional(),
  externalId: z.string().min(2).max(80).optional(),
  memberCount: z.number().int().min(1).max(1000000).optional(),
  warnThreshold: z.number().int().min(10).max(90).optional(),
  blockThreshold: z.number().int().min(20).max(100).optional(),
  actionMode: z.enum(["warn", "delete", "mute"]).optional(),
  autoExpandShorteners: z.boolean().optional(),
  enableSandbox: z.boolean().optional(),
  enableMessageNlp: z.boolean().optional(),
  botActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!hasRole(user, ["admin", "moderator"])) {
      return NextResponse.json(
        { error: "Forbidden: moderator or admin role required" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const groupId = Number(id);
    if (!Number.isInteger(groupId) || groupId <= 0) {
      return NextResponse.json({ error: "Invalid group ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 }
      );
    }

    const existingRows = await db
      .select()
      .from(groups)
      .where(eq(groups.id, groupId))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: "Group not found" }, { status: 404 });
    }

    const nextWarn = parsed.data.warnThreshold ?? existing.warnThreshold;
    const nextBlock = parsed.data.blockThreshold ?? existing.blockThreshold;
    if (nextBlock <= nextWarn) {
      return NextResponse.json(
        { error: "blockThreshold must be greater than warnThreshold" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(groups)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(groups.id, groupId))
      .returning();

    return NextResponse.json({ group: updated });
  } catch (err) {
    console.error("PATCH /api/groups/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update group" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!hasRole(user, ["admin"])) {
      return NextResponse.json(
        { error: "Forbidden: admin role required to disconnect a group" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const groupId = Number(id);
    if (!Number.isInteger(groupId) || groupId <= 0) {
      return NextResponse.json({ error: "Invalid group ID" }, { status: 400 });
    }

    const deleted = await db
      .delete(groups)
      .where(eq(groups.id, groupId))
      .returning({ id: groups.id });

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Group not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: groupId });
  } catch (err) {
    console.error("DELETE /api/groups/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to disconnect group" },
      { status: 500 }
    );
  }
}
