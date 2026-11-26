import "server-only";
import type { PaymentProvider } from "../types";

/**
 * Cash / manual provider: collections are recorded by an office bearer, so the
 * app stays fully usable with no gateway connected.
 */
export const manualProvider: PaymentProvider = {
  id: "manual",
  label: "Manual (cash at meeting)",
  isConfigured: () => true,
  async initiateCollection() {
    throw new Error("Payments are recorded by the treasurer for now. Ask them to record your payment.");
  },
  parseWebhook: () => null,
};
