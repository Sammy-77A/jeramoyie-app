"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { eq, or } from "drizzle-orm";
import { db } from "@/db";
import { communityCustomers } from "@/db/schema";
import { hashPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { formToObject, registerSchema } from "@/lib/validation";

export type CommunityRegisterState = { error?: string; fieldErrors?: Record<string, string> };

export async function communityRegisterAction(
  _prev: CommunityRegisterState,
  formData: FormData,
): Promise<CommunityRegisterState> {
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

  const existing = await db
    .select({ id: communityCustomers.id, phoneNumber: communityCustomers.phoneNumber })
    .from(communityCustomers)
    .where(or(eq(communityCustomers.phoneNumber, phone), eq(communityCustomers.nationalId, nationalId)))
    .limit(1);
  if (existing.length) {
    return { error: "An account already uses that phone number or national ID." };
  }

  const [row] = await db
    .insert(communityCustomers)
    .values({
      fullName: name,
      phoneNumber: phone,
      nationalId,
      email: email ?? null,
      passwordHash: await hashPassword(password),
      status: "active",
    })
    .returning({ id: communityCustomers.id });

  const h = await headers();
  await createSession("customer", row.id, {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent"),
  });

  redirect("/community");
}
