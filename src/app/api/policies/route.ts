import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { policyRules, groups } from "@/db/schema";
import { desc } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed";
import { getSessionUser, hasRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

const createPolicySchema = z.object({
  pattern: z.string().min(2, "Domain, IP, or keyword pattern is required").max(200),
  ruleType: z.enum(["allow", "block"]),
  matchType: z.enum(["domain", "wildcard", "ip", "keyword"]).default("domain"),
  scope: z.enum(["global", "group"]).default("global"),
  groupId: z.number().int().positive().nullable().optional(),
  reason: z.string().min(3, "Please provide a brief audit reason").max(400),
});

export async function GET(request: Request) {
  try {
    await ensureSeeded();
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

    const { searchParams } = new URL(request.url);
    const ruleType = searchParams.get("ruleType");
    const search = searchParams.get("search")?.trim().toLowerCase() ?? "";

    const [rules, allGroups] = await Promise.all([
      db.select().from(policyRules).orderBy(desc(policyRules.createdAt)),
      db.select().from(groups),
    ]);

    const groupMap = new Map(allGroups.map((g) => [g.id, g.name]));

    const filtered = rules
      .filter((r) => {
        if (ruleType && ruleType !== "all" && r.ruleType !== ruleType) return false;
        if (search) {
          const hay = `${r.pattern} ${r.reason} ${r.createdBy}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .map((r) => ({
        ...r,
        groupName: r.groupId ? groupMap.get(r.groupId) ?? null : null,
      }));

    return NextResponse.json({ rules: filtered });
  } catch (err) {
    console.error("GET /api/policies error:", err);
    return NextResponse.json(
      { error: "Failed to load policy rules" },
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
    if (!hasRole(user, ["admin", "analyst"])) {
      return NextResponse.json(
        { error: "Forbidden: analyst or admin role required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = createPolicySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid policy rule" },
        { status: 400 }
      );
    }

    const scope = parsed.data.scope;
    const groupId = scope === "group" ? parsed.data.groupId ?? null : null;

    const [created] = await db
      .insert(policyRules)
      .values({
        pattern: parsed.data.pattern.trim().toLowerCase(),
        ruleType: parsed.data.ruleType,
        matchType: parsed.data.matchType,
        scope,
        groupId,
        reason: parsed.data.reason.trim(),
        createdBy: user.name,
        hitCount: 0,
      })
      .returning();

    return NextResponse.json({ rule: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/policies error:", err);
    return NextResponse.json(
      { error: "Failed to create policy rule" },
      { status: 500 }
    );
  }
}
