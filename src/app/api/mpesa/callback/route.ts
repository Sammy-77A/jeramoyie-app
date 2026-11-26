import { NextResponse, type NextRequest } from "next/server";
import { handleStkCallback, type StkCallback } from "@/lib/services/payments";
import { env } from "@/lib/env";

/**
 * Safaricom STK callback. Always answers 200 so Safaricom stops retrying, but
 * logs why a payload was ignored.
 */
export async function POST(request: NextRequest) {
  if (env.MPESA_CALLBACK_SECRET) {
    const provided =
      request.nextUrl.searchParams.get("key") ?? request.headers.get("x-callback-secret") ?? "";
    if (provided !== env.MPESA_CALLBACK_SECRET) {
      return NextResponse.json({ ResultCode: 1, ResultDesc: "Rejected" }, { status: 401 });
    }
  }

  let payload: StkCallback;
  try {
    payload = (await request.json()) as StkCallback;
  } catch {
    return NextResponse.json({ ResultCode: 1, ResultDesc: "Invalid JSON" }, { status: 400 });
  }

  try {
    const result = await handleStkCallback(payload);
    if (!result.handled) console.warn("stk callback ignored:", result.reason);
  } catch (error) {
    console.error("stk callback failed:", error);
  }

  return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
}

export async function GET() {
  return NextResponse.json({ status: "stk callback endpoint", method: "POST" });
}
