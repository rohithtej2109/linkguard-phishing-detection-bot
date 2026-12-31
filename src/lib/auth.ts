import { cookies, headers } from "next/headers";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { eq } from "drizzle-orm";

const SESSION_COOKIE_NAME = "linkguard_session";
const SESSION_HEADER_NAME = "x-linkguard-session";
const SESSION_TTL_DAYS = 14;

export interface SafeUser {
  id: number;
  email: string;
  name: string;
  role: string;
  createdAt: Date;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

async function isSecureRequest(request?: Request): Promise<boolean> {
  try {
    const hdrs = request ? request.headers : await headers();
    const forwardedProto = hdrs.get("x-forwarded-proto") ?? "";
    const origin = hdrs.get("origin") ?? "";
    const referer = hdrs.get("referer") ?? "";

    return (
      forwardedProto.includes("https") ||
      origin.startsWith("https://") ||
      referer.startsWith("https://")
    );
  } catch {
    return false;
  }
}

export async function getRequestSessionToken(
  request?: Request
): Promise<string | null> {
  if (request) {
    const reqHeader = request.headers.get(SESSION_HEADER_NAME)?.trim();
    if (reqHeader) return reqHeader;
  }

  try {
    const hdrs = await headers();
    const customHeader = hdrs.get(SESSION_HEADER_NAME)?.trim();
    if (customHeader) return customHeader;
  } catch {
    // headers() unavailable outside request context
  }

  try {
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(SESSION_COOKIE_NAME)?.value?.trim();
    if (cookieToken) return cookieToken;
  } catch {
    // cookies() unavailable outside request context
  }

  return null;
}

export async function createSession(
  userId: number,
  request?: Request
): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  );

  await db.insert(sessions).values({
    id: token,
    userId,
    expiresAt,
  });

  try {
    const secure = await isSecureRequest(request);
    const cookieStore = await cookies();

    cookieStore.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: secure ? "none" : "lax",
      secure,
      expires: expiresAt,
      path: "/",
    });
  } catch (err) {
    console.warn("Session cookie set skipped:", err);
  }

  return token;
}

export async function destroySession(request?: Request): Promise<void> {
  const token = await getRequestSessionToken(request);

  if (token) {
    await db.delete(sessions).where(eq(sessions.id, token));
  }

  try {
    const secure = await isSecureRequest(request);
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: secure ? "none" : "lax",
      secure,
      expires: new Date(0),
      path: "/",
    });
  } catch {
    // ignore cookie clear errors
  }
}

export async function getSessionUser(
  request?: Request
): Promise<SafeUser | null> {
  const token = await getRequestSessionToken(request);

  if (!token) {
    return null;
  }

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      createdAt: users.createdAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, token))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return null;
  }

  if (new Date(row.expiresAt).getTime() <= Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, token)).catch(() => {});
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    createdAt: row.createdAt,
  };
}

export function hasRole(
  user: SafeUser | null,
  allowedRoles: readonly string[]
): boolean {
  if (!user) return false;
  return allowedRoles.includes(user.role);
}
