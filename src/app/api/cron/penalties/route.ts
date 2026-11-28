import { NextResponse, type NextRequest } from "next/server";
import { runPenalties } from "@/lib/services/loans";
import { cronGuard } from "@/lib/cron-auth";

/**
 * Weekly penalty sweep: 10% on active loans older than three months.
 * Called by an external scheduler with ?key=$CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const rejected = cronGuard(request);
  if (rejected) return rejected;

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
