import { NextResponse } from "next/server";
import { ensureSeeded } from "@/db/seed";
import { getSessionUser } from "@/lib/auth";
import { loadDashboardBundle } from "@/lib/dashboard-data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const dashboard = await loadDashboardBundle();
    return NextResponse.json({ user, dashboard });
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json(
      { error: "Failed to load dashboard bundle." },
      { status: 500 }
    );
  }
}
