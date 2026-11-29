import { NextResponse, type NextRequest } from "next/server";
import { handlePaymentWebhook } from "@/lib/services/payments";
import { checkWebhook } from "@/lib/payments/webhook-auth";

/**
 * Single webhook entry point for every gateway:
 *   /api/payments/webhook/<provider-id>
 *
 * The adapter named in the URL parses its own payload; this route only decides
 * auth. Duplicates and unknown references are acknowledged so providers stop
 * retrying; a failed ledger write is answered 500 so they do retry.
 */
export async function POST(request: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;

  // Read the body as text first: a signature is computed over the bytes as
  // sent, so parsing and re-serialising would break it.
  const raw = await request.text();
  const check = checkWebhook(provider, request, raw);
  if (!check.ok) {
    console.warn(`[webhook:${provider}] rejected — ${check.reason}`);
    return NextResponse.json({ ok: false, error: "unauthorised" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = raw ? JSON.parse(raw) : {};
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
