import { NextResponse, type NextRequest } from "next/server";
import { runPenalties } from "@/lib/services/loans";
import { env } from "@/lib/env";

/**
 * Weekly penalty sweep: 10% on active loans older than three months.
 * Called by an external scheduler with ?key=$CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  if (!env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  if (request.nextUrl.searchParams.get("key") !== env.CRON_SECRET) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }

  try {
    const count = await runPenalties();
    return NextResponse.json({ status: "ok", penalised: count, at: new Date().toISOString() });
  } catch (error) {
    return NextResponse.json(
      { status: "error", message: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
