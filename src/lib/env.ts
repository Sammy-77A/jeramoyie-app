import { z } from "zod";

/**
 * Env is parsed once, at import time, so a missing secret fails at boot rather
 * than halfway through a payment. Optional integrations stay optional.
 */
const schema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 chars"),

  /** Active payment adapter id. Add it to the providers registry when adding one. */
  PAYMENT_PROVIDER: z.enum(["payhero", "daraja", "manual"]).default("manual"),

  /** PayHero: API username/password pair (Basic auth) and the collection channel. */
  PAYHERO_API_USERNAME: z.string().optional(),
  PAYHERO_API_PASSWORD: z.string().optional(),
  PAYHERO_AUTH_TOKEN: z.string().optional(),
  PAYHERO_CHANNEL_ID: z.string().optional(),

  MPESA_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  MPESA_CONSUMER_KEY: z.string().optional(),
  MPESA_CONSUMER_SECRET: z.string().optional(),
  MPESA_SHORTCODE: z.string().optional(),
  MPESA_PASSKEY: z.string().optional(),
  MPESA_CALLBACK_URL: z.string().url().optional(),
  MPESA_CALLBACK_SECRET: z.string().optional(),
  MPESA_REG_FEE: z.coerce.number().default(200),

  B2C_CONSUMER_KEY: z.string().optional(),
  B2C_CONSUMER_SECRET: z.string().optional(),
  B2C_SHORTCODE: z.string().optional(),
  B2C_INITIATOR: z.string().optional(),
  B2C_SECURITY_CREDENTIAL: z.string().optional(),
  B2C_RESULT_URL: z.string().url().optional(),
  B2C_TIMEOUT_URL: z.string().url().optional(),

  RESEND_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().default("Jeramoyie <no-reply@jeramoyie.co.ke>"),

  CRON_SECRET: z.string().optional(),
  /** Optional shared key checked by /api/payments/webhook/* (?key= or x-webhook-secret). */
  PAYMENT_WEBHOOK_SECRET: z.string().optional(),
  /** Per-provider overrides; fall back to PAYMENT_WEBHOOK_SECRET. */
  PAYHERO_WEBHOOK_SECRET: z.string().optional(),
  DARAJA_WEBHOOK_SECRET: z.string().optional(),
  /** Reject webhook calls outright when no secret is configured. */
  PAYMENT_WEBHOOK_STRICT: z
    .string()
    .optional()
    .transform((v) => v === "true" || v === "1"),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env = parsed.data;

export const emailConfigured = Boolean(env.RESEND_API_KEY);
