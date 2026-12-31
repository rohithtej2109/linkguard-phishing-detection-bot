import React from "react";
import { getSessionUser } from "@/lib/auth";
import { ensureSeeded } from "@/db/seed";
import { loadDashboardBundle, type DashboardBundle } from "@/lib/dashboard-data";
import { DashboardShell } from "@/components/DashboardShell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialUser = null;
  let initialDashboard: DashboardBundle | null = null;

  try {
    await ensureSeeded();
    const u = await getSessionUser();
    if (u) {
      initialUser = {
        ...u,
        createdAt: u.createdAt.toISOString(),
      };
      initialDashboard = await loadDashboardBundle();
    }
  } catch (err) {
    console.warn("Initial session bootstrap skipped:", err);
  }

  return (
    <DashboardShell
      initialUser={initialUser}
      initialDashboard={initialDashboard}
    />
  );
}
