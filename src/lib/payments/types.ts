/**
 * Payment provider contract.
 *
 * Nothing outside `src/lib/payments/providers/*` may mention a vendor. Services
 * talk to this interface only, so switching Daraja for PayHero, Paystack or a
 * bank API means adding one adapter and changing PAYMENT_PROVIDER.
 */

export type CollectionRequest = {
  /** E.164-ish local format expected by the provider, e.g. 2547XXXXXXXX */
  phone: string;
  amount: number;
  /** Our own reference (member id based), echoed back where the provider allows */
  reference: string;
  description: string;
};

export type CollectionResult = {
  /** Provider-side id used later to reconcile the webhook */
  providerReference: string;
  /** What to show the payer */
  message: string;
  /** Free-form provider payload, stored for support/debugging */
  raw?: unknown;
};

export type PaymentStatus = "pending" | "succeeded" | "failed";

/** Normalised result of a provider webhook. */
export type PaymentEvent = {
  providerReference: string;
  status: PaymentStatus;
  amount?: number;
  /** Human-readable receipt the payer can quote (e.g. M-Pesa code) */
  receipt?: string;
  message?: string;
  raw?: unknown;
};

export type PayoutRequest = {
  phone: string;
  amount: number;
  remarks: string;
  reference?: string;
};

export type PayoutResult = {
  providerReference: string;
  status: PaymentStatus;
  raw?: unknown;
};

export interface PaymentProvider {
  /** Stable id stored on every payment row, e.g. "daraja". */
  readonly id: string;
  /** Human label for the UI. */
  readonly label: string;
  /** True only when every credential this provider needs is present. */
  isConfigured(): boolean;
  /** Ask the payer to approve a charge on their phone. */
  initiateCollection(input: CollectionRequest): Promise<CollectionResult>;
  /** Poll a pending collection by provider reference. */
  queryCollection?(providerReference: string): Promise<PaymentEvent | null>;
  /** Translate a raw webhook body into a normalised event. */
  parseWebhook(payload: unknown): PaymentEvent | null;
  /**
   * Send money out (dividends, welfare). Optional: no provider in use has one
   * today, so dividends and welfare are recorded by hand from the office
   * screens. Implementing this method is all a new provider has to add to make
   * those screens offer a transfer button — see docs/PAYOUTS.md.
   */
  sendPayout?(input: PayoutRequest): Promise<PayoutResult>;
}

export class PaymentProviderError extends Error {
  constructor(
    message: string,
    readonly providerId: string,
  ) {
    super(message);
    this.name = "PaymentProviderError";
  }
}
