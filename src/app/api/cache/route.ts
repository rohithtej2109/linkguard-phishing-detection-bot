import { NextResponse } from "next/server";
import { db } from "@/db";
import { urlCache } from "@/db/schema";
import { getSessionUser, hasRole } from "@/lib/auth";

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!hasRole(user, ["admin"])) {
      return NextResponse.json(
        { error: "Forbidden: admin role required to flush URL cache" },
        { status: 403 }
      );
    }
    await db.delete(urlCache);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/cache error:", err);
    return NextResponse.json(
      { error: "Failed to flush URL cache" },
      { status: 500 }
    );
  }
}
