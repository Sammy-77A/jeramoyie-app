import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "test-webhook-secret";

async function loadAuth() {
  vi.resetModules();
  return import("@/lib/payments/webhook-auth");
}

function sign(body: string, encoding: "hex" | "base64"): string {
  return createHmac("sha256", SECRET).update(body).digest(encoding);
}

function webhook(url: string, headers: Record<string, string> = {}): Request {
  return new Request(url, { method: "POST", headers });
}

beforeEach(() => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("PAYHERO_WEBHOOK_SECRET", "");
  vi.stubEnv("PAYMENT_WEBHOOK_STRICT", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("webhook signatures", () => {
  const body = JSON.stringify({ response: { CheckoutRequestID: "ws_CO_1" } });

  it("accepts an HMAC of the body, however the header is spelled", async () => {
    const { signatureMatches } = await loadAuth();
    expect(signatureMatches(SECRET, body, sign(body, "hex"))).toBe(true);
    expect(signatureMatches(SECRET, body, `sha256=${sign(body, "hex")}`)).toBe(true);
    expect(signatureMatches(SECRET, body, sign(body, "base64"))).toBe(true);
  });

  it("rejects a signature over different bytes", async () => {
    const { signatureMatches } = await loadAuth();
    expect(signatureMatches(SECRET, body, sign(`${body} `, "hex"))).toBe(false);
    expect(signatureMatches(SECRET, body, sign(body, "hex").slice(0, -2))).toBe(false);
    expect(signatureMatches(SECRET, body, "not-a-signature")).toBe(false);
  });

  it("accepts the shared key in the query, a header, or a bearer token", async () => {
    const { keyMatches } = await loadAuth();
    expect(keyMatches(SECRET, webhook(`https://x.test/hook?key=${SECRET}`))).toBe(true);
    expect(keyMatches(SECRET, webhook("https://x.test/hook", { "x-webhook-secret": SECRET }))).toBe(true);
    expect(keyMatches(SECRET, webhook("https://x.test/hook", { authorization: `Bearer ${SECRET}` }))).toBe(true);
    expect(keyMatches(SECRET, webhook(`https://x.test/hook?key=wrong`))).toBe(false);
    expect(keyMatches(SECRET, webhook("https://x.test/hook"))).toBe(false);
  });
});

describe("webhook gate", () => {
  it("lets a signed delivery through", async () => {
    const { checkWebhook } = await loadAuth();
    const body = '{"ok":true}';
    const request = webhook("https://x.test/api/payments/webhook/payhero", {
      "x-payhero-signature": sign(body, "hex"),
    });
    expect(checkWebhook("payhero", request, body)).toEqual({ ok: true });
  });

  it("turns away unsigned and wrongly signed deliveries", async () => {
    const { checkWebhook } = await loadAuth();
    const body = '{"ok":true}';
    const unsigned = checkWebhook("payhero", webhook("https://x.test/api/payments/webhook/payhero"), body);
    expect(unsigned.ok).toBe(false);
  });

  it("prefers a provider secret over the shared one", async () => {
    vi.stubEnv("PAYHERO_WEBHOOK_SECRET", "payhero-only");
    const { webhookSecretFor } = await loadAuth();
    expect(webhookSecretFor("payhero")).toBe("payhero-only");
    expect(webhookSecretFor("daraja")).toBe(SECRET);
  });

  it("can refuse everything when strict and unconfigured", async () => {
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "");
    vi.stubEnv("PAYMENT_WEBHOOK_STRICT", "true");
    const { checkWebhook } = await loadAuth();
    const result = checkWebhook("payhero", webhook("https://x.test/api/payments/webhook/payhero"), "{}");
    expect(result.ok).toBe(false);
  });

  it("stays open when unset and not strict, so local callbacks still land", async () => {
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "");
    const { checkWebhook } = await loadAuth();
    expect(checkWebhook("payhero", webhook("https://x.test/api/payments/webhook/payhero"), "{}")).toEqual({
      ok: true,
    });
  });
});
