import { z } from "zod";

/**
 * Kenyan phone numbers are stored canonically as 2547XXXXXXXX so that M-Pesa
 * requests, lookups and unique indexes all agree. The old app stored whatever
 * the user typed, which is why the same member could exist twice.
 */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");
  if (/^254(7|1)\d{8}$/.test(digits)) return digits;
  if (/^0(7|1)\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^(7|1)\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

export const phoneSchema = z
  .string()
  .trim()
  .min(9, "Enter a phone number")
  .transform((v) => normalizePhone(v))
  .refine((v): v is string => v !== null, "Use a valid Kenyan number, e.g. 0712 345 678");

export const nationalIdSchema = z
  .string()
  .trim()
  .regex(/^\d{7,9}$/, "National ID should be 7 to 9 digits");

export const nameSchema = z
  .string()
  .trim()
  .min(3, "Enter your full name")
  .max(160, "That name is too long");

export const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address")
  .max(190)
  .optional()
  .or(z.literal("").transform(() => undefined));

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your phone number or email"),
  password: z.string().min(1, "Enter your password"),
});

export const registerSchema = z
  .object({
    name: nameSchema,
    nationalId: nationalIdSchema,
    phone: phoneSchema,
    email: emailSchema,
    password: z.string().min(8, "Use at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const amountSchema = z.coerce
  .number({ message: "Enter an amount" })
  .positive("Amount must be greater than zero")
  .max(5_000_000, "That amount is above the allowed maximum")
  .transform((v) => Math.round(v * 100) / 100);

/** Turns a FormData object into a plain object for zod. */
export function formToObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}
