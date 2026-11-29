import "server-only";
import { headers } from "next/headers";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Database-backed throttling that survives restarts and works across instances.
 * Used for login attempts and M-Pesa initiation.
 */
export async function isRateLimited(
  actionType: string,
  identifier: string,
  max: number,
  windowMinutes: number,
): Promise<boolean> {
  const since = new Date(Date.now() - windowMinutes * 60 * 1000);
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(rateLimits)
    .where(
      and(
        eq(rateLimits.actionType, actionType),
        eq(rateLimits.identifier, identifier),
        gte(rateLimits.attemptedAt, since),
      ),
    );

  return (rows[0]?.count ?? 0) >= max;
}

export async function recordAttempt(actionType: string, identifier: string): Promise<void> {
  await db.insert(rateLimits).values({ actionType, identifier });
}

export async function clearAttempts(actionType: string, identifier: string): Promise<void> {
  await db
    .delete(rateLimits)
    .where(and(eq(rateLimits.actionType, actionType), eq(rateLimits.identifier, identifier)));
}

/**
 * The caller's address, first hop of x-forwarded-for. Behind Cloudflare/Render
 * that is the client; with no proxy it is the connection itself. An unknown
 * address falls back to one shared bucket, which throttles harder rather than
 * not at all.
 */
export async function callerIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
