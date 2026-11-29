import { NextResponse, type NextRequest } from "next/server";
import { handlePaymentWebhook } from "@/lib/services/payments";
import { env } from "@/lib/env";

/**
 * Single webhook entry point for every gateway:
 *   /api/payments/webhook/<provider-id>
 *
 * The adapter named in the URL parses its own payload; this route only decides
 * auth and always answers 2xx so providers stop retrying. A rejected or
 * duplicate delivery is logged, never surfaced as an error to the provider.
 */
export async function POST(request: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;

  if (env.PAYMENT_WEBHOOK_SECRET) {
    const provided =
      request.nextUrl.searchParams.get("key") ?? request.headers.get("x-webhook-secret") ?? "";
    if (provided !== env.PAYMENT_WEBHOOK_SECRET) {
      return NextResponse.json({ ok: false, error: "unauthorised" }, { status: 401 });
    }
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }

  try {
    const result = await handlePaymentWebhook(provider, payload);
    if (!result.handled) console.warn(`[webhook:${provider}] ignored — ${result.reason}`);
  } catch (error) {
    // A failed delivery must not be acknowledged: the claim rolls back, the
    // payment stays pending, and the provider's retry is what credits it.
    console.error(`[webhook:${provider}] failed`, error);
    return NextResponse.json({ ok: false, error: "retry" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function GET(_request: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  return NextResponse.json({ endpoint: `/api/payments/webhook/${provider}`, method: "POST" });
}
