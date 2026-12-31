import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { feedbackReports, policyRules, scans, urlCache } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";

const updateFeedbackSchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "queued_for_retrain"]),
  createPolicyRule: z.boolean().optional(),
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

    const { id } = await context.params;
    const reportId = Number(id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid status" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(feedbackReports)
      .set({
        status: parsed.data.status,
        reviewedBy: user.name,
        updatedAt: new Date(),
      })
      .where(eq(feedbackReports.id, reportId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    // If approved or queued with policy sync, optionally update scan cache / create allow/block rule
    if (
      (parsed.data.status === "approved" || parsed.data.status === "queued_for_retrain") &&
      parsed.data.createPolicyRule
    ) {
      const scanRows = await db
        .select()
        .from(scans)
        .where(eq(scans.id, updated.scanId))
        .limit(1);
      const scan = scanRows[0];
      if (scan) {
        const ruleType = updated.expectedVerdict === "safe" ? "allow" : "block";
        await db.insert(policyRules).values({
          pattern: scan.domain,
          ruleType,
          matchType: "domain",
          scope: "global",
          groupId: null,
          reason: `Auto-generated from approved ${updated.reportType.replace("_", " ")} feedback #${updated.id}`,
          createdBy: user.name,
          hitCount: 0,
        });
        // Invalidate cache entry for this URL
        await db
          .delete(urlCache)
          .where(eq(urlCache.normalizedUrl, scan.normalizedUrl));
      }
    }

    return NextResponse.json({ report: updated });
  } catch (err) {
    console.error("PATCH /api/feedback/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to review feedback report" },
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

    const { id } = await context.params;
    const reportId = Number(id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
    }

    const deleted = await db
      .delete(feedbackReports)
      .where(eq(feedbackReports.id, reportId))
      .returning({ id: feedbackReports.id });

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: reportId });
  } catch (err) {
    console.error("DELETE /api/feedback/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete feedback report" },
      { status: 500 }
    );
  }
}
