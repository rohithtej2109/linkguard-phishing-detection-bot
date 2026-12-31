import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { scans, groups, campaigns } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed";
import { getSessionUser } from "@/lib/auth";
import { executeAndPersistScan } from "@/lib/scan-service";

export const dynamic = "force-dynamic";

const createScanSchema = z.object({
  url: z.string().min(3, "Please enter a URL or /scan command").max(2000),
  messageContext: z.string().max(2000).optional(),
  source: z.enum(["manual", "telegram", "discord", "slack", "api"]).optional(),
  groupId: z.number().int().positive().nullable().optional(),
  bypassCache: z.boolean().optional(),
});

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const verdictFilter = searchParams.get("verdict");
    const sourceFilter = searchParams.get("source");
    const groupIdFilter = searchParams.get("groupId");
    const campaignIdFilter = searchParams.get("campaignId");
    const search = searchParams.get("search")?.trim().toLowerCase() ?? "";

    const [allScans, allGroups, allCampaigns] = await Promise.all([
      db.select().from(scans).orderBy(desc(scans.createdAt)).limit(250),
      db.select().from(groups),
      db.select().from(campaigns),
    ]);

    const groupMap = new Map(allGroups.map((g) => [g.id, g]));
    const campaignMap = new Map(allCampaigns.map((c) => [c.id, c]));

    const filtered = allScans.filter((s) => {
      if (verdictFilter && verdictFilter !== "all" && s.verdict !== verdictFilter) {
        return false;
      }
      if (sourceFilter && sourceFilter !== "all" && s.source !== sourceFilter) {
        return false;
      }
      if (groupIdFilter && groupIdFilter !== "all" && String(s.groupId) !== groupIdFilter) {
        return false;
      }
      if (
        campaignIdFilter &&
        campaignIdFilter !== "all" &&
        String(s.campaignId) !== campaignIdFilter
      ) {
        return false;
      }
      if (search) {
        const hay = `${s.rawInput} ${s.normalizedUrl} ${s.domain} ${s.explanation} ${s.submittedBy}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const enriched = filtered.map((s) => ({
      ...s,
      groupName: s.groupId ? groupMap.get(s.groupId)?.name ?? null : null,
      groupPlatform: s.groupId ? groupMap.get(s.groupId)?.platform ?? null : null,
      campaignName: s.campaignId ? campaignMap.get(s.campaignId)?.name ?? null : null,
    }));

    return NextResponse.json({ scans: enriched });
  } catch (err) {
    console.error("GET /api/scans error:", err);
    return NextResponse.json(
      { error: "Failed to load scan records." },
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
    const parsed = createScanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid scan input" },
        { status: 400 }
      );
    }

    const { scan, groupConfig } = await executeAndPersistScan({
      rawInput: parsed.data.url,
      messageContext: parsed.data.messageContext,
      source: parsed.data.source ?? "manual",
      groupId: parsed.data.groupId ?? null,
      submittedBy: user.name,
      bypassCache: parsed.data.bypassCache ?? false,
    });

    let campaignName: string | null = null;
    if (scan.campaignId) {
      const cRows = await db
        .select({ name: campaigns.name })
        .from(campaigns)
        .where(eq(campaigns.id, scan.campaignId))
        .limit(1);
      campaignName = cRows[0]?.name ?? null;
    }

    return NextResponse.json(
      {
        scan: {
          ...scan,
          groupName: groupConfig?.name ?? null,
          groupPlatform: groupConfig?.platform ?? null,
          campaignName,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/scans error:", err);
    return NextResponse.json(
      { error: "Failed to execute detection pipeline." },
      { status: 500 }
    );
  }
}
