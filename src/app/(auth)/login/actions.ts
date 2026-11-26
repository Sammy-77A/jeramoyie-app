"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { eq, or } from "drizzle-orm";
import { db } from "@/db";
import { loginAttempts, members, securityLog } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { isRateLimited, recordAttempt, clearAttempts } from "@/lib/rate-limit";
import { loginSchema, normalizePhone } from "@/lib/validation";

export type LoginState = { error?: string };

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    identifier: String(formData.get("identifier") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form and try again" };
  }

  const raw = parsed.data.identifier.trim();
  const phone = normalizePhone(raw);
  const identifier = phone ?? raw.toLowerCase();

  if (await isRateLimited("member_login", identifier, 8, 15)) {
    return { error: "Too many attempts. Wait a few minutes and try again." };
  }

  const rows = await db
    .select()
    .from(members)
    .where(or(eq(members.phone, identifier), eq(members.email, identifier)))
    .limit(1);

  const member = rows[0];
  const ok = member ? await verifyPassword(parsed.data.password, member.passwordHash) : false;

  await db.insert(loginAttempts).values({
    userType: "member",
    identifier,
    succeeded: ok,
    ipAddress: (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  });

  if (!member || !ok) {
    await recordAttempt("member_login", identifier);
    await db.insert(securityLog).values({
      eventType: "login_failed",
      userType: "member",
      details: `identifier=${identifier}`,
    });
    return { error: "Those details do not match a member account." };
  }

  if (member.status === "suspended") {
    return { error: "This account is suspended. Please speak to the secretary." };
  }

  await clearAttempts("member_login", identifier);
  await db.update(members).set({ lastLogin: new Date() }).where(eq(members.id, member.id));

  const h = await headers();
  await createSession("member", member.id, {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent"),
  });

  redirect(member.paid ? "/dashboard" : "/pending");
}
