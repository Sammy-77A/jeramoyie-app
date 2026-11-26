import "server-only";
import { env } from "@/lib/env";
import type { PaymentProvider } from "./types";
import { providers } from "./providers";
import type { PaymentEvent } from "./types";

export * from "./types";
export { providers };

/**
 * The active provider. Selected by PAYMENT_PROVIDER so services never import a
 * vendor module directly; swapping gateways is a config change plus one adapter.
 */
export function getPaymentProvider(): PaymentProvider {
  const provider = providers[env.PAYMENT_PROVIDER];
  if (!provider) {
    throw new Error(
      `Unknown PAYMENT_PROVIDER "${env.PAYMENT_PROVIDER}". Known: ${Object.keys(providers).join(", ")}`,
    );
  }
  return provider;
}

/** True when the active provider can actually charge a phone right now. */
export function collectionsAvailable(): boolean {
  return getPaymentProvider().id !== "manual" && getPaymentProvider().isConfigured();
}

export function payoutsAvailable(): boolean {
  const provider = getPaymentProvider();
  return typeof provider.sendPayout === "function" && provider.isConfigured();
}

/** Used by the webhook route: resolve the adapter named in the URL. */
export function getProviderById(id: string): PaymentProvider | null {
  return providers[id] ?? null;
}

export function parseAnyWebhook(providerId: string, payload: unknown): PaymentEvent | null {
  return getProviderById(providerId)?.parseWebhook(payload) ?? null;
}
