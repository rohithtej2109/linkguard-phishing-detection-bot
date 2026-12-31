import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createSession, verifyPassword } from "@/lib/auth";
import { ensureSeeded } from "@/db/seed";
import { loadDashboardBundle } from "@/lib/dashboard-data";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

export async function POST(request: Request) {
  try {
    await ensureSeeded();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body. Please provide email and password." },
        { status: 400 }
      );
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Please provide a valid email and password.",
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    const user = rows[0];
    if (!user) {
      return NextResponse.json(
        {
          error:
            "No account found with that email. Use a Demo Sign-In button or switch to Create Account.",
        },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Incorrect password. Please try again." },
        { status: 401 }
      );
    }

    const [sessionToken, dashboard] = await Promise.all([
      createSession(user.id, request),
      loadDashboardBundle(),
    ]);

    return NextResponse.json({
      sessionToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
      },
      dashboard,
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Failed to sign in due to a server error. Please try again." },
      { status: 500 }
    );
  }
}
