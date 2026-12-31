import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { policyRules } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser, hasRole } from "@/lib/auth";

const updatePolicySchema = z.object({
  pattern: z.string().min(2).max(200).optional(),
  ruleType: z.enum(["allow", "block"]).optional(),
  matchType: z.enum(["domain", "wildcard", "ip", "keyword"]).optional(),
  scope: z.enum(["global", "group"]).optional(),
  groupId: z.number().int().positive().nullable().optional(),
  reason: z.string().min(3).max(400).optional(),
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
    if (!hasRole(user, ["admin", "analyst"])) {
      return NextResponse.json(
        { error: "Forbidden: analyst or admin role required" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const ruleId = Number(id);
    if (!Number.isInteger(ruleId) || ruleId <= 0) {
      return NextResponse.json({ error: "Invalid rule ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updatePolicySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update" },
        { status: 400 }
      );
    }

    const existingRows = await db
      .select()
      .from(policyRules)
      .where(eq(policyRules.id, ruleId))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    }

    const nextScope = parsed.data.scope ?? existing.scope;
    const nextGroupId =
      nextScope === "global"
        ? null
        : parsed.data.groupId !== undefined
        ? parsed.data.groupId
        : existing.groupId;

    if (nextScope === "group" && !nextGroupId) {
      return NextResponse.json(
        { error: "groupId is required when scope is 'group'" },
        { status: 400 }
      );
    }

    const updateFields: Partial<typeof policyRules.$inferInsert> = {
      ...parsed.data,
      scope: nextScope,
      groupId: nextGroupId,
    };
    if (parsed.data.pattern !== undefined) {
      updateFields.pattern = parsed.data.pattern.trim().toLowerCase();
    }
    if (parsed.data.reason !== undefined) {
      updateFields.reason = parsed.data.reason.trim();
    }

    const [updated] = await db
      .update(policyRules)
      .set(updateFields)
      .where(eq(policyRules.id, ruleId))
      .returning();

    return NextResponse.json({ rule: updated });
  } catch (err) {
    console.error("PATCH /api/policies/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update policy rule" },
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
    if (!hasRole(user, ["admin", "analyst"])) {
      return NextResponse.json(
        { error: "Forbidden: analyst or admin role required" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const ruleId = Number(id);
    if (!Number.isInteger(ruleId) || ruleId <= 0) {
      return NextResponse.json({ error: "Invalid rule ID" }, { status: 400 });
    }

    const deleted = await db
      .delete(policyRules)
      .where(eq(policyRules.id, ruleId))
      .returning({ id: policyRules.id });

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: ruleId });
  } catch (err) {
    console.error("DELETE /api/policies/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete rule" },
      { status: 500 }
    );
  }
}
