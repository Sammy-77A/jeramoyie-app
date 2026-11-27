import "server-only";
import type { PaymentProvider } from "../types";
import { darajaProvider } from "./daraja";
import { manualProvider } from "./manual";
import { payheroProvider } from "./payhero";

/**
 * Registry of available adapters. Adding a gateway means adding its module and
 * one line here — nothing else in the app refers to a vendor by name.
 */
export const providers: Record<string, PaymentProvider> = {
  [manualProvider.id]: manualProvider,
  [darajaProvider.id]: darajaProvider,
  [payheroProvider.id]: payheroProvider,
};
