import { NextResponse } from "next/server";

/**
 * Keep-warm ping.
 *
 * Render's free plan sleeps a service after ~15 minutes without traffic. An
 * external scheduler calling this every 10 minutes keeps it awake for the price
 * of an empty response: no database, no auth, two bytes.
 *
 * force-dynamic matters: without it Next would render this at build time and
 * serve it from the edge, which never wakes the container.
 */
export const dynamic = "force-dynamic";

const headers = {
  "content-type": "text/plain; charset=utf-8",
  "cache-control": "no-store, max-age=0",
};

export function GET() {
  return new NextResponse("OK", { status: 200, headers });
}

export function HEAD() {
  return new NextResponse(null, { status: 200, headers });
}
