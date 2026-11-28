import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";

/**
 * Shared guard for /api/cron/*. The secret can arrive three ways so schedulers
 * can keep it out of the URL (and therefore out of proxy logs):
 *
 *   ?key=<secret>
 *   x-cron-secret: <secret>
 *   Authorization: Bearer <secret>
 *
 * Returns a response to send when the call must be rejected, or null to proceed.
 */
export function cronGuard(request: NextRequest): NextResponse | null {
  if (!env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  }

  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const provided =
    request.nextUrl.searchParams.get("key") ??
    request.headers.get("x-cron-secret") ??
    bearer ??
    "";

  // Constant-time-ish comparison; the secret is fixed and short.
  const expected = env.CRON_SECRET;
  const same =
    provided.length === expected.length &&
    provided.split("").every((char, index) => char === expected[index]);

  if (!same) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }

  return null;
}
