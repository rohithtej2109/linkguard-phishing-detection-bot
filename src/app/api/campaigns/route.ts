import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { campaigns, scans } from "@/db/schema";
import { desc } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const createCampaignSchema = z.object({
  name: z.string().min(3, "Campaign name is required").max(120),
  targetedBrand: z.string().min(2, "Targeted brand is required").max(60),
  kitSignature: z.string().min(2).max(80),
  sharedIp: z.string().min(3).max(60),
  sharedAsn: z.string().min(3).max(120),
  certFingerprint: z.string().min(4).max(120),
  severity: z.enum(["critical", "high", "medium"]).default("high"),
  status: z.enum(["active", "monitoring", "mitigated"]).default("active"),
  notes: z.string().max(1000).optional(),
});

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [allCampaigns, allScans] = await Promise.all([
      db.select().from(campaigns).orderBy(desc(campaigns.lastSeenAt)),
      db.select().from(scans).orderBy(desc(scans.createdAt)),
    ]);

    const enriched = allCampaigns.map((camp) => {
      const linked = allScans.filter((s) => s.campaignId === camp.id);
      return {
        ...camp,
        actualLinkedCount: linked.length,
        sampleScans: linked.slice(0, 5).map((s) => ({
          id: s.id,
          domain: s.domain,
          normalizedUrl: s.normalizedUrl,
          riskScore: s.riskScore,
          verdict: s.verdict,
          createdAt: s.createdAt,
        })),
      };
    });

    return NextResponse.json({ campaigns: enriched });
  } catch (err) {
    console.error("GET /api/campaigns error:", err);
    return NextResponse.json(
      { error: "Failed to load threat campaigns" },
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
    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid campaign data" },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(campaigns)
      .values({
        ...parsed.data,
        notes: parsed.data.notes ?? "",
        linkedScanCount: 0,
      })
      .returning();

    return NextResponse.json(
      {
        campaign: {
          ...created,
          actualLinkedCount: 0,
          sampleScans: [],
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/campaigns error:", err);
    return NextResponse.json(
      { error: "Failed to create campaign" },
      { status: 500 }
    );
  }
}
