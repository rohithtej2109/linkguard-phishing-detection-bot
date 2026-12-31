import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSeeded } from "@/db/seed";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const user = await getSessionUser(request);
    return NextResponse.json({ user });
  } catch (err) {
    console.error("Session lookup error:", err);
    return NextResponse.json({ user: null }, { status: 500 });
  }
}
