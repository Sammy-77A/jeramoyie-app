import "server-only";
import { env } from "@/lib/env";
import type {
  CollectionRequest,
  CollectionResult,
  PaymentEvent,
  PaymentProvider,
  PayoutRequest,
  PayoutResult,
} from "../types";
import { PaymentProviderError } from "../types";

/**
 * Safaricom Daraja adapter. Everything vendor-shaped (OAuth, STK Push,
 * CheckoutRequestID, CallbackMetadata) is confined to this file.
 */
const BASE =
  env.MPESA_ENV === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";

/** Derived from APP_URL so no environment-specific callback URL is hardcoded. */
const callbackUrl = `${env.APP_URL.replace(/\/$/, "")}/api/payments/webhook/daraja`;

let cachedToken: { token: string; expiresAt: number } | null = null;

function configured(): boolean {
  return Boolean(
    env.MPESA_CONSUMER_KEY && env.MPESA_CONSUMER_SECRET && env.MPESA_SHORTCODE && env.MPESA_PASSKEY,
  );
}

async function accessToken(consumerKey?: string, consumerSecret?: string): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) return cachedToken.token;

  const key = consumerKey ?? env.MPESA_CONSUMER_KEY;
  const secret = consumerSecret ?? env.MPESA_CONSUMER_SECRET;
  if (!key || !secret) throw new PaymentProviderError("Daraja credentials are missing", "daraja");

  const res = await fetch(`${BASE}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}` },
  });
  if (!res.ok) {
    throw new PaymentProviderError(`Daraja auth failed (${res.status})`, "daraja");
  }
  const data = (await res.json()) as { access_token: string; expires_in?: string };
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + Number(data.expires_in ?? 3599) * 1000,
  };
  return data.access_token;
}

function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(
    d.getMinutes(),
  )}${pad(d.getSeconds())}`;
}

type DarajaCallback = {
  Body?: {
    stkCallback?: {
      MerchantRequestID?: string;
      CheckoutRequestID?: string;
      ResultCode?: number;
      ResultDesc?: string;
      CallbackMetadata?: { Item?: Array<{ Name: string; Value: string | number }> };
    };
  };
};

export const darajaProvider: PaymentProvider = {
  id: "daraja",
  label: "M-Pesa (Daraja)",

  isConfigured: configured,

  async initiateCollection(input: CollectionRequest): Promise<CollectionResult> {
    if (!configured()) throw new PaymentProviderError("M-Pesa is not configured", "daraja");

    const access = await accessToken();
    const ts = timestamp();
    const password = Buffer.from(`${env.MPESA_SHORTCODE}${env.MPESA_PASSKEY}${ts}`).toString("base64");

    const res = await fetch(`${BASE}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: env.MPESA_SHORTCODE,
        Password: password,
        Timestamp: ts,
        TransactionType: "CustomerPayBillOnline",
        Amount: Math.max(1, Math.round(input.amount)),
        PartyA: input.phone,
        PartyB: env.MPESA_SHORTCODE,
        PhoneNumber: input.phone,
        CallBackURL: callbackUrl,
        AccountReference: input.reference.slice(0, 12),
        TransactionDesc: input.description.slice(0, 13),
      }),
    });

    const body = (await res.json()) as {
      CheckoutRequestID?: string;
      ResponseCode?: string;
      ResponseDescription?: string;
      CustomerMessage?: string;
      errorMessage?: string;
    };

    if (!res.ok || body.ResponseCode !== "0" || !body.CheckoutRequestID) {
      throw new PaymentProviderError(
        body.errorMessage ?? body.ResponseDescription ?? `STK Push failed (${res.status})`,
        "daraja",
      );
    }

    return {
      providerReference: body.CheckoutRequestID,
      message: body.CustomerMessage ?? "Check your phone to approve the payment",
      raw: body,
    };
  },

  async queryCollection(providerReference: string): Promise<PaymentEvent | null> {
    const access = await accessToken();
    const ts = timestamp();
    const password = Buffer.from(`${env.MPESA_SHORTCODE}${env.MPESA_PASSKEY}${ts}`).toString("base64");

    const res = await fetch(`${BASE}/mpesa/stkpushquery/v1/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: env.MPESA_SHORTCODE,
        Password: password,
        Timestamp: ts,
        CheckoutRequestID: providerReference,
      }),
    });

    const body = (await res.json()) as { ResultCode?: string; ResultDesc?: string };
    if (!body.ResultCode) return null;
    return {
      providerReference,
      status: body.ResultCode === "0" ? "succeeded" : "failed",
      message: body.ResultDesc,
      raw: body,
    };
  },

  parseWebhook(payload: unknown): PaymentEvent | null {
    const cb = (payload as DarajaCallback)?.Body?.stkCallback;
    if (!cb?.CheckoutRequestID) return null;

    const items = new Map((cb.CallbackMetadata?.Item ?? []).map((i) => [i.Name, i.Value]));
    return {
      providerReference: cb.CheckoutRequestID,
      status: cb.ResultCode === 0 ? "succeeded" : "failed",
      amount: items.has("Amount") ? Number(items.get("Amount")) : undefined,
      receipt: items.has("MpesaReceiptNumber") ? String(items.get("MpesaReceiptNumber")) : undefined,
      message: cb.ResultDesc,
      raw: payload,
    };
  },

  async sendPayout(input: PayoutRequest): Promise<PayoutResult> {
    if (!env.B2C_CONSUMER_KEY || !env.B2C_SECURITY_CREDENTIAL) {
      throw new PaymentProviderError("Daraja B2C is not configured", "daraja");
    }
    const access = await accessToken(env.B2C_CONSUMER_KEY, env.B2C_CONSUMER_SECRET);
    const res = await fetch(`${BASE}/mpesa/b2c/v1/paymentrequest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        InitiatorName: env.B2C_INITIATOR,
        SecurityCredential: env.B2C_SECURITY_CREDENTIAL,
        CommandID: "BusinessPayment",
        Amount: Math.max(1, Math.round(input.amount)),
        PartyA: env.B2C_SHORTCODE,
        PartyB: input.phone,
        Remarks: input.remarks.slice(0, 100),
        QueueTimeOutURL: callbackUrl,
        ResultURL: callbackUrl,
      }),
    });
    const body = (await res.json()) as { ConversationID?: string; ResponseCode?: string };
    if (!res.ok || body.ResponseCode !== "0") {
      throw new PaymentProviderError(`B2C payout failed (${res.status})`, "daraja");
    }
    return {
      providerReference: body.ConversationID ?? "",
      status: "pending",
      raw: body,
    };
  },
};
