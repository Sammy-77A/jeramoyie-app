"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { communityCustomers, loginAttempts } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { isRateLimited, recordAttempt, clearAttempts } from "@/lib/rate-limit";
import { loginSchema, normalizePhone } from "@/lib/validation";

export type CommunityLoginState = { error?: string };

export async function communityLoginAction(
  _prev: CommunityLoginState,
  formData: FormData,
): Promise<CommunityLoginState> {
  const parsed = loginSchema.safeParse({
    identifier: String(formData.get("identifier") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };

  const phone = normalizePhone(parsed.data.identifier) ?? parsed.data.identifier.trim();
  if (await isRateLimited("customer_login", phone, 8, 15)) {
    return { error: "Too many attempts. Wait a few minutes." };
  }

  const rows = await db
    .select()
    .from(communityCustomers)
    .where(eq(communityCustomers.phoneNumber, phone))
    .limit(1);
  const customer = rows[0];
  const ok = customer ? await verifyPassword(parsed.data.password, customer.passwordHash) : false;

  await db.insert(loginAttempts).values({
    userType: "customer",
    identifier: phone,
    succeeded: ok,
    ipAddress: (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  });

  if (!customer || !ok) {
    await recordAttempt("customer_login", phone);
    return { error: "Those details do not match an account." };
  }
  if (customer.status === "suspended") return { error: "This account is suspended." };

  await clearAttempts("customer_login", phone);
  const h = await headers();
  await createSession("customer", customer.id, {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent"),
  });

  redirect("/community");
}
