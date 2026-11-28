import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, retryOnReset } from "@/db";
import { sessions, type userType } from "@/db/schema";

/**
 * Sessions are rows in Postgres; the cookie only carries a random token and the
 * table stores its SHA-256, so a database leak cannot be replayed as a login.
 */
const COOKIE_NAME = "jm_session";
const SESSION_DAYS = 14;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type SessionUser = {
  userType: (typeof userType.enumValues)[number];
  userId: number;
};

export async function createSession(
  userTypeValue: SessionUser["userType"],
  userId: number,
  meta: { ip?: string | null; userAgent?: string | null } = {},
): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    id: hashToken(token),
    userType: userTypeValue,
    userId,
    expiresAt,
    ipAddress: meta.ip ?? null,
    userAgent: meta.userAgent ?? null,
  });

  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    // Secure everywhere except plain-HTTP local runs, so `next start` on
    // http://127.0.0.1 can still sign in while testing.
    secure: process.env.NODE_ENV === "production" && !process.env.APP_URL?.includes("localhost") && !process.env.APP_URL?.includes("127.0.0.1"),
    path: "/",
    expires: expiresAt,
  });

  // Opportunistic cleanup; cheap and keeps the table from growing forever.
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}

export async function getSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const rows = await retryOnReset(() =>
    db
      .select({ userType: sessions.userType, userId: sessions.userId })
      .from(sessions)
      .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())))
      .limit(1),
  );

  return rows[0] ?? null;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  }
  jar.delete(COOKIE_NAME);
}
