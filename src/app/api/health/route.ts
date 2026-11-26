import { NextResponse } from "next/server";
import { sql } from "@/db";

/**
 * Render health check. Reports the database round trip so a deploy that cannot
 * reach Postgres fails the health check instead of serving broken pages.
 */
export async function GET() {
  const started = Date.now();
  try {
    await sql`select 1`;
    return NextResponse.json({
      status: "online",
      database: "ok",
      latencyMs: Date.now() - started,
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "degraded",
        database: "unreachable",
        message: error instanceof Error ? error.message : "unknown error",
      },
      { status: 503 },
    );
  }
}
