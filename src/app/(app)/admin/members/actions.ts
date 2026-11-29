"use server";

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { members, sessions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { hashPassword, passwordProblems } from "@/lib/password";
import { logAdminAction } from "@/lib/services/audit";
import { emailSchema } from "@/lib/validation";

export type OfficeState = { ok?: string; error?: string } | null;

/** Office fallback for members who would rather give their address at a meeting. */
export async function setMemberEmail(_prev: OfficeState, formData: FormData): Promise<OfficeState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const raw = String(formData.get("email") ?? "").trim();
  if (!Number.isFinite(id)) return { error: "Choose a member first." };

  if (raw === "") {
    await db.update(members).set({ email: null, updatedAt: new Date() }).where(eq(members.id, id));
    await logAdminAction(admin.id, "Member email cleared", `member=${id}`);
    return { ok: "Email removed. That member only sees alerts inside the app now." };
  }

  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) return { error: "That is not a valid email address." };

  const email = String(parsed.data).toLowerCase();
  const clash = await db.select({ id: members.id }).from(members).where(eq(members.email, email)).limit(1);
  if (clash[0] && clash[0].id !== id) return { error: "That address is already on another member's account." };

  await db.update(members).set({ email, updatedAt: new Date() }).where(eq(members.id, id));
  await logAdminAction(admin.id, "Member email set", `member=${id}`);
  return { ok: "Email saved. Receipts, reminders and reset links now reach them there." };
}

/**
 * Office fallback for members with no email: set a password they can be told at
 * the meeting. Every live session for that member is dropped.
 */
export async function setMemberPassword(_prev: OfficeState, formData: FormData): Promise<OfficeState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const password = String(formData.get("password") ?? "").trim();
  if (!Number.isFinite(id)) return { error: "Choose a member first." };

  const problems = passwordProblems(password);
  if (problems.length > 0) return { error: `Use a password with ${problems.join(", ")}.` };

  const [member] = await db.select({ name: members.name }).from(members).where(eq(members.id, id)).limit(1);
  if (!member) return { error: "That member no longer exists." };

  await db
    .update(members)
    .set({ passwordHash: await hashPassword(password), updatedAt: new Date() })
    .where(eq(members.id, id));
  await db.delete(sessions).where(and(eq(sessions.userId, id), eq(sessions.userType, "member")));
  await logAdminAction(admin.id, "Member password reset by office", `member=${id}`);

  return { ok: `Password changed for ${member.name}. Any open session was signed out; tell them the new password.` };
}
