import { NextResponse } from "next/server";
import { db } from "@/db";
import { scans, groups, campaigns } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser, hasRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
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
    const scanId = Number(id);
    if (!Number.isInteger(scanId) || scanId <= 0) {
      return NextResponse.json({ error: "Invalid scan ID" }, { status: 400 });
    }

    const rows = await db
      .select()
      .from(scans)
      .where(eq(scans.id, scanId))
      .limit(1);

    const scan = rows[0];
    if (!scan) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    let groupName: string | null = null;
    let groupPlatform: string | null = null;
    if (scan.groupId) {
      const g = await db
        .select()
        .from(groups)
        .where(eq(groups.id, scan.groupId))
        .limit(1);
      groupName = g[0]?.name ?? null;
      groupPlatform = g[0]?.platform ?? null;
    }

    let campaignName: string | null = null;
    if (scan.campaignId) {
      const c = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.id, scan.campaignId))
        .limit(1);
      campaignName = c[0]?.name ?? null;
    }

    return NextResponse.json({
      scan: {
        ...scan,
        groupName,
        groupPlatform,
        campaignName,
      },
    });
  } catch (err) {
    console.error("GET /api/scans/[id] error:", err);
    return NextResponse.json({ error: "Failed to load scan" }, { status: 500 });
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
    const scanId = Number(id);
    if (!Number.isInteger(scanId) || scanId <= 0) {
      return NextResponse.json({ error: "Invalid scan ID" }, { status: 400 });
    }

    const deleted = await db
      .delete(scans)
      .where(eq(scans.id, scanId))
      .returning({ id: scans.id });

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: scanId });
  } catch (err) {
    console.error("DELETE /api/scans/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete scan" },
      { status: 500 }
    );
  }
}
