import "server-only";
import { createHmac } from "node:crypto";
import { env } from "@/lib/env";
import { equalText } from "@/lib/timing";

/**
 * Webhook authenticity.
 *
 * Each provider may have its own secret, falling back to the shared
 * PAYMENT_WEBHOOK_SECRET. Two shapes are accepted:
 *
 *   1. a signature header — HMAC-SHA256 of the raw body, as `sha256=<hex>`,
 *      bare hex, or base64 (which covers Daraja's style);
 *   2. a shared key in `?key=`, `x-webhook-secret`, or `Authorization: Bearer`.
 *
 * Comparison is constant-time: the old `provided !== secret` leaked length and
 * prefix information through timing. With PAYMENT_WEBHOOK_STRICT=true an
 * unconfigured secret rejects every call instead of quietly accepting them.
 */

export type WebhookCheck = { ok: true } | { ok: false; reason: string };

export function webhookSecretFor(providerId: string): string | null {
  const specific =
    providerId === "payhero"
      ? env.PAYHERO_WEBHOOK_SECRET
      : providerId === "daraja"
        ? env.DARAJA_WEBHOOK_SECRET
        : undefined;
  return specific || env.PAYMENT_WEBHOOK_SECRET || null;
}

/** `?key=`, `x-webhook-secret`, or a bearer token. */
export function keyMatches(secret: string, request: Request): boolean {
  const url = new URL(request.url);
  const candidates = [
    url.searchParams.get("key"),
    request.headers.get("x-webhook-secret"),
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, ""),
  ];
  return candidates.some((value) => value != null && value !== "" && equalText(secret, value));
}

/** HMAC-SHA256 of the raw body, tolerating the usual header spellings. */
export function signatureMatches(secret: string, rawBody: string, header: string): boolean {
  const digest = createHmac("sha256", secret).update(rawBody, "utf8").digest();
  const hex = digest.toString("hex");
  const base64 = digest.toString("base64");
  const cleaned = header.trim().replace(/^sha256=/i, "");
  return equalText(hex, cleaned.toLowerCase()) || equalText(base64, cleaned);
}

const SIGNATURE_HEADERS = ["x-webhook-signature", "x-payhero-signature", "x-signature"];

/** Decide whether a delivery may be processed. */
export function checkWebhook(
  providerId: string,
  request: Request,
  rawBody: string,
): WebhookCheck {
  const secret = webhookSecretFor(providerId);
  if (!secret) {
    if (env.PAYMENT_WEBHOOK_STRICT) {
      return { ok: false, reason: "no webhook secret configured" };
    }
    return { ok: true };
  }

  for (const name of SIGNATURE_HEADERS) {
    const header = request.headers.get(name);
    if (header && signatureMatches(secret, rawBody, header)) return { ok: true };
  }

  if (keyMatches(secret, request)) return { ok: true };
  return { ok: false, reason: "bad signature or key" };
}
