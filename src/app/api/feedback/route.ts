import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { feedbackReports, scans } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const createFeedbackSchema = z.object({
  scanId: z.number().int().positive(),
  reportType: z.enum(["false_positive", "false_negative"]),
  expectedVerdict: z.enum(["safe", "suspicious", "malicious"]),
  notes: z.string().min(5, "Please explain why the verdict should change").max(1000),
});

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status");

    const rows = await db
      .select({
        feedback: feedbackReports,
        scan: {
          id: scans.id,
          domain: scans.domain,
          normalizedUrl: scans.normalizedUrl,
          verdict: scans.verdict,
          riskScore: scans.riskScore,
          explanation: scans.explanation,
          source: scans.source,
        },
      })
      .from(feedbackReports)
      .innerJoin(scans, eq(feedbackReports.scanId, scans.id))
      .orderBy(desc(feedbackReports.createdAt));

    const filtered = rows.filter((r) =>
      statusFilter && statusFilter !== "all"
        ? r.feedback.status === statusFilter
        : true
    );

    return NextResponse.json({
      reports: filtered.map((r) => ({
        ...r.feedback,
        scan: r.scan,
      })),
    });
  } catch (err) {
    console.error("GET /api/feedback error:", err);
    return NextResponse.json(
      { error: "Failed to load feedback reports" },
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
    const parsed = createFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid feedback report" },
        { status: 400 }
      );
    }

    const scanRows = await db
      .select()
      .from(scans)
      .where(eq(scans.id, parsed.data.scanId))
      .limit(1);
    if (scanRows.length === 0) {
      return NextResponse.json({ error: "Referenced scan not found" }, { status: 404 });
    }

    const [created] = await db
      .insert(feedbackReports)
      .values({
        scanId: parsed.data.scanId,
        reportType: parsed.data.reportType,
        expectedVerdict: parsed.data.expectedVerdict,
        reportedBy: `${user.name} (${user.role})`,
        notes: parsed.data.notes.trim(),
        status: "pending",
      })
      .returning();

    return NextResponse.json(
      {
        report: {
          ...created,
          scan: {
            id: scanRows[0].id,
            domain: scanRows[0].domain,
            normalizedUrl: scanRows[0].normalizedUrl,
            verdict: scanRows[0].verdict,
            riskScore: scanRows[0].riskScore,
            explanation: scanRows[0].explanation,
            source: scanRows[0].source,
          },
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/feedback error:", err);
    return NextResponse.json(
      { error: "Failed to submit feedback report" },
      { status: 500 }
    );
  }
}
