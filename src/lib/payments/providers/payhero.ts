import "server-only";
import { env } from "@/lib/env";
import type {
  CollectionRequest,
  CollectionResult,
  PaymentEvent,
  PaymentProvider,
} from "../types";
import { PaymentProviderError } from "../types";

/**
 * PayHero adapter (Kenya, M-Pesa collections through a registered channel).
 *
 * Shape of the vendor API lives here and nowhere else:
 *   POST /api/v2/payments          initiate an STK push
 *   GET  /api/v2/transaction-status reconcile by reference or M-Pesa code
 *   callback body                 { response: { CheckoutRequestID, ResultCode, ... } }
 *
 * Auth is HTTP Basic. PayHero issues an API username/password pair (used here
 * as base64(user:pass)); a pre-minted dashboard token is also accepted.
 */
const BASE = "https://backend.payhero.co.ke/api/v2";

/** Where PayHero posts the result. Includes the shared secret when one is set. */
function callbackUrl(): string {
  const base = `${env.APP_URL.replace(/\/$/, "")}/api/payments/webhook/payhero`;
  return env.PAYMENT_WEBHOOK_SECRET
    ? `${base}?key=${encodeURIComponent(env.PAYMENT_WEBHOOK_SECRET)}`
    : base;
}

function configured(): boolean {
  const hasToken = Boolean(env.PAYHERO_AUTH_TOKEN);
  const hasPair = Boolean(env.PAYHERO_API_USERNAME && env.PAYHERO_API_PASSWORD);
  return Boolean((hasToken || hasPair) && env.PAYHERO_CHANNEL_ID);
}

/** PayHero documents local numbers (07XXXXXXXX); our records hold 254XXXXXXXXX. */
function localPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (/^254\d{9}$/.test(digits)) return `0${digits.slice(3)}`;
  if (/^\d{9}$/.test(digits)) return `0${digits}`;
  return digits;
}

function authHeader(): string {
  // Preferred: the API username/password pair from the dashboard (Basic auth).
  if (env.PAYHERO_API_USERNAME && env.PAYHERO_API_PASSWORD) {
    const pair = `${env.PAYHERO_API_USERNAME}:${env.PAYHERO_API_PASSWORD}`;
    return `Basic ${Buffer.from(pair).toString("base64")}`;
  }

  const token = env.PAYHERO_AUTH_TOKEN ?? "";
  if (!token) throw new PaymentProviderError("PayHero credentials are missing", "payhero");
  // Tolerate a pasted "username:password" pair in the token field too.
  return token.includes(":") ? `Basic ${Buffer.from(token).toString("base64")}` : `Basic ${token}`;
}

async function request(path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });

  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  if (!res.ok) {
    const message =
      pickString(body, "message", "detail", "error") ?? `PayHero request failed (${res.status})`;
    throw new PaymentProviderError(message, "payhero");
  }
  return body;
}

/** Case-insensitive field lookup: PayHero capitalises callback keys. */
function pickString(obj: Record<string, unknown> | undefined, ...keys: string[]): string | undefined {
  if (!obj) return undefined;
  for (const key of keys) {
    const wanted = key.toLowerCase();
    for (const [k, v] of Object.entries(obj)) {
      if (k.toLowerCase() !== wanted) continue;
      if (v === null || v === undefined || v === "") continue;
      return String(v);
    }
  }
  return undefined;
}

function pickNumber(obj: Record<string, unknown> | undefined, ...keys: string[]): number | undefined {
  const raw = pickString(obj, ...keys);
  if (raw === undefined) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

type PayHeroStatus = { status?: string; success?: boolean };

export const payheroProvider: PaymentProvider = {
  id: "payhero",
  label: "M-Pesa (PayHero)",

  isConfigured: configured,

  async initiateCollection(input: CollectionRequest): Promise<CollectionResult> {
    if (!configured()) {
      throw new PaymentProviderError("PayHero is not configured", "payhero");
    }

    const body = await request("/payments", {
      method: "POST",
      body: JSON.stringify({
        amount: Math.max(1, Math.round(input.amount)),
        phone_number: localPhone(input.phone),
        channel_id: Number(env.PAYHERO_CHANNEL_ID),
        provider: "m-pesa",
        external_reference: input.reference.slice(0, 50),
        customer_name: undefined,
        callback_url: callbackUrl(),
      }),
    });

    const success = body.success === undefined ? true : Boolean(body.success);
    const checkout = pickString(body, "CheckoutRequestID", "checkout_request_id");
    const reference = pickString(body, "reference", "id");

    if (!success || !(checkout ?? reference)) {
      throw new PaymentProviderError(
        pickString(body, "message", "detail", "error") ?? "PayHero rejected the payment",
        "payhero",
      );
    }

    return {
      // The callback carries CheckoutRequestID, so that is what we key on.
      providerReference: checkout ?? reference!,
      message: pickString(body, "message") ?? "Check your phone and enter your M-Pesa PIN",
      raw: body,
    };
  },

  async queryCollection(providerReference: string): Promise<PaymentEvent | null> {
    const body = await request(
      `/transaction-status?reference=${encodeURIComponent(providerReference)}`,
      { method: "GET" },
    );

    const state = pickString(body, "status")?.toUpperCase();
    if (!state) return null;

    const receipt =
      pickString(body, "provider_reference", "third_party_reference", "mpesa_code") ?? undefined;

    return {
      providerReference:
        pickString(body, "CheckoutRequestID", "checkout_request_id", "reference") ?? providerReference,
      status: state === "SUCCESS" ? "succeeded" : state === "FAILED" ? "failed" : "pending",
      amount: pickNumber(body, "amount", "Amount"),
      receipt,
      message: pickString(body, "message", "status"),
      raw: body,
    };
  },

  parseWebhook(payload: unknown): PaymentEvent | null {
    const root = (payload ?? {}) as Record<string, unknown>;
    const inner = (root.response ?? root.Response ?? root) as Record<string, unknown>;

    const providerReference =
      pickString(inner, "CheckoutRequestID", "checkout_request_id") ??
      pickString(inner, "MerchantRequestID", "merchant_request_id") ??
      pickString(inner, "ExternalReference", "external_reference") ??
      pickString(root, "reference");

    if (!providerReference) return null;

    const resultCode = pickNumber(inner, "ResultCode", "result_code");
    const statusText = (pickString(inner, "Status", "status") ?? "").toLowerCase();

    // The outer `status` is only a delivery flag — PayHero sends `true` for a
    // cancelled payment too, so it must never be read as success. The result
    // code is authoritative when present.
    const succeeded =
      resultCode !== undefined
        ? resultCode === 0
        : ["success", "successful", "completed"].includes(statusText);

    return {
      providerReference,
      status: succeeded ? "succeeded" : "failed",
      amount: pickNumber(inner, "Amount", "amount"),
      receipt: pickString(inner, "MpesaReceiptNumber", "mpesa_receipt_number"),
      message: pickString(inner, "ResultDesc", "result_desc", "status"),
      raw: payload,
    };
  },
};

/** Exposed for the connection test script; not part of the provider contract. */
export const payheroMeta = { callbackUrl, configured };
