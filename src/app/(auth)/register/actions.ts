"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { eq, or } from "drizzle-orm";
import { db } from "@/db";
import { members, pendingRegistrations, securityLog } from "@/db/schema";
import { hashPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { formToObject, registerSchema } from "@/lib/validation";
import { collectionsAvailable } from "@/lib/payments";
import { callerIp, isRateLimited, recordAttempt } from "@/lib/rate-limit";

export type RegisterState = { error?: string; fieldErrors?: Record<string, string> };

export async function registerAction(
  _prev: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const parsed = registerSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { fieldErrors, error: "Check the highlighted fields." };
  }

  const { name, nationalId, phone, email, password } = parsed.data;

  // Registration is the cheapest way to fill the table with junk accounts, so
  // both the number and the address are throttled. The wording matches the
  // duplicate-account message closely enough not to confirm anything.
  const ip = await callerIp();
  if (
    (await isRateLimited("register_phone", phone, 3, 60)) ||
    (await isRateLimited("register_ip", ip, 10, 60))
  ) {
    return { error: "Too many registration attempts from here. Try again in an hour." };
  }
  await recordAttempt("register_phone", phone);
  await recordAttempt("register_ip", ip);

  const existing = await db
    .select({ id: members.id, phone: members.phone, nationalId: members.nationalId })
    .from(members)
    .where(or(eq(members.phone, phone), eq(members.nationalId, nationalId)))
    .limit(1);

  if (existing.length > 0) {
    return {
      error:
        existing[0].phone === phone
          ? "That phone number is already registered."
          : "That national ID is already registered.",
    };
  }

  const passwordHash = await hashPassword(password);
  const token = randomBytes(24).toString("base64url");

  /**
   * Membership is paid for up front. With Daraja configured the applicant waits
   * on an STK Push; without it (local/sandbox) the account is created unpaid so
   * the office can mark the fee as received.
   */
  if (collectionsAvailable()) {
    await db.insert(pendingRegistrations).values({
      token,
      name,
      nationalId,
      phone,
      passwordHash,
    });
    redirect(`/pending?token=${token}`);
  }

  const inserted = await db
    .insert(members)
    .values({ name, nationalId, phone, email: email ?? null, passwordHash, paid: false })
    .returning({ id: members.id });

  const h = await headers();
  await createSession("member", inserted[0].id, {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent"),
  });

  await db.insert(securityLog).values({
    eventType: "member_registered_unpaid",
    userType: "member",
    userId: inserted[0].id,
    details: "Registration created without fee payment (Daraja not configured)",
  });

  redirect("/pending");
}
