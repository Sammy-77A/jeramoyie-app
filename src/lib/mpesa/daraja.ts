import "server-only";
import { env, mpesaConfigured, b2cConfigured } from "@/lib/env";

/**
 * Safaricom Daraja client. One place for OAuth, STK Push and B2C, so callbacks
 * and initiation always agree on the shape of CheckoutRequestID.
 */
const BASE =
  env.MPESA_ENV === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";

type OAuth = { access_token: string; expires_in: string };

let cachedToken: { token: string; expiresAt: number } | null = null;

async function token(consumerKey?: string, consumerSecret?: string): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) return cachedToken.token;

  const key = consumerKey ?? env.MPESA_CONSUMER_KEY;
  const secret = consumerSecret ?? env.MPESA_CONSUMER_SECRET;
  if (!key || !secret) throw new Error("Daraja consumer key/secret are not configured");

  const basic = Buffer.from(`${key}:${secret}`).toString("base64");
  const res = await fetch(`${BASE}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${basic}` },
  });
  if (!res.ok) throw new Error(`Daraja auth failed (${res.status}): ${await res.text()}`);

  const data = (await res.json()) as OAuth;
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

export type StkRequest = {
  phone: string; // 2547XXXXXXXX
  amount: number;
  accountReference: string;
  description: string;
};

export type StkResponse = {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
};

export async function stkPush(input: StkRequest): Promise<StkResponse> {
  if (!mpesaConfigured) throw new Error("M-Pesa is not configured");
  const access = await token();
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
      CallBackURL: env.MPESA_CALLBACK_URL,
      AccountReference: input.accountReference.slice(0, 12),
      TransactionDesc: input.description.slice(0, 13),
    }),
  });

  const body = (await res.json()) as StkResponse & { errorMessage?: string };
  if (!res.ok || body.ResponseCode !== "0") {
    throw new Error(`STK Push failed: ${body.errorMessage ?? body.ResponseDescription ?? res.status}`);
  }
  return body;
}

export type StkQueryResponse = {
  ResponseCode: string;
  ResultCode?: string;
  ResultDesc?: string;
  CheckoutRequestID?: string;
};

export async function stkQuery(checkoutRequestId: string): Promise<StkQueryResponse> {
  const access = await token();
  const ts = timestamp();
  const password = Buffer.from(`${env.MPESA_SHORTCODE}${env.MPESA_PASSKEY}${ts}`).toString("base64");

  const res = await fetch(`${BASE}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: env.MPESA_SHORTCODE,
      Password: password,
      Timestamp: ts,
      CheckoutRequestID: checkoutRequestId,
    }),
  });
  return (await res.json()) as StkQueryResponse;
}

export type B2cRequest = {
  phone: string;
  amount: number;
  remarks: string;
  occasion?: string;
};

export async function b2cPayment(input: B2cRequest): Promise<Record<string, unknown>> {
  if (!b2cConfigured) throw new Error("B2C is not configured");
  const access = await token(env.B2C_CONSUMER_KEY, env.B2C_CONSUMER_SECRET);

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
      QueueTimeOutURL: env.B2C_TIMEOUT_URL,
      ResultURL: env.B2C_RESULT_URL,
      Occasion: input.occasion?.slice(0, 100),
    }),
  });

  const body = (await res.json()) as Record<string, unknown>;
  if (!res.ok) throw new Error(`B2C failed (${res.status}): ${JSON.stringify(body)}`);
  return body;
}

export { mpesaConfigured, b2cConfigured };
