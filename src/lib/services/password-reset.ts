import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/db";
import { members, passwordResets, sessions } from "@/db/schema";
import { env } from "@/lib/env";
import { hashPassword } from "@/lib/password";
import { sendEmail } from "@/lib/notify";
import { isRateLimited, recordAttempt } from "@/lib/rate-limit";

const TOKEN_MINUTES = 60;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function normalisePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (/^254\d{9}$/.test(digits)) return digits;
  if (/^0\d{9}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^\d{9}$/.test(digits)) return `254${digits}`;
  return value.trim();
}

/**
 * Start a reset. Always resolves the same way whether or not the account
 * exists, so the form cannot be used to discover who is a member.
 */
export async function requestPasswordReset(identifier: string): Promise<{ emailed: boolean }> {
  const trimmed = identifier.trim();
  if (!trimmed) return { emailed: false };

  const key = trimmed.includes("@") ? trimmed.toLowerCase() : normalisePhone(trimmed);

  if (await isRateLimited("password_reset", key, 3, 60)) {
    return { emailed: false };
  }
  await recordAttempt("password_reset", key);

  const rows = await db
    .select()
    .from(members)
    .where(trimmed.includes("@") ? eq(members.email, key) : eq(members.phone, key))
    .limit(1);
  const member = rows[0];
  if (!member?.email) return { emailed: false };

  // Only the newest link should work.
  await db
    .delete(passwordResets)
    .where(and(eq(passwordResets.userId, member.id), eq(passwordResets.userType, "member"), eq(passwordResets.used, false)));

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TOKEN_MINUTES * 60 * 1000);

  await db.insert(passwordResets).values({
    userType: "member",
    userId: member.id,
    phone: member.phone,
    token: hashToken(token),
    expiresAt,
  });

  const link = `${env.APP_URL.replace(/\/$/, "")}/reset-password?token=${token}`;
  const result = await sendEmail({
    to: member.email,
    subject: "Reset your Jeramoyie password",
    text: `Hi ${member.name.split(" ")[0]},\n\nUse this link within ${TOKEN_MINUTES} minutes to set a new password:\n${link}\n\nIf you did not ask for this, ignore the message — your password stays as it is.`,
  });

  if (!result.ok) {
    console.error("password reset email failed", result.error);
    return { emailed: false };
  }
  return { emailed: true };
}

export type ResetOutcome = { ok: true } | { ok: false; reason: string };

/** Consume a reset token: set the new password and drop every live session. */
export async function resetPassword(token: string, password: string): Promise<ResetOutcome> {
  if (!token) return { ok: false, reason: "This link is incomplete" };

  const rows = await db
    .select()
    .from(passwordResets)
    .where(
      and(
        eq(passwordResets.token, hashToken(token)),
        eq(passwordResets.used, false),
        gt(passwordResets.expiresAt, new Date()),
      ),
    )
    .limit(1);

  const reset = rows[0];
  if (!reset) return { ok: false, reason: "This link has expired or was already used. Ask for a new one." };

  const [member] = await db.select().from(members).where(eq(members.id, reset.userId)).limit(1);
  if (!member) return { ok: false, reason: "That account no longer exists" };

  await db.update(members).set({ passwordHash: await hashPassword(password), updatedAt: new Date() }).where(eq(members.id, member.id));
  await db.update(passwordResets).set({ used: true }).where(eq(passwordResets.id, reset.id));
  // Anyone signed in with the old password is signed out.
  await db.delete(sessions).where(and(eq(sessions.userId, member.id), eq(sessions.userType, "member")));

  return { ok: true };
}

/** True when the token still exists, for rendering the form or a dead-end. */
export async function resetTokenValid(token: string): Promise<boolean> {
  if (!token) return false;
  const rows = await db
    .select({ id: passwordResets.id })
    .from(passwordResets)
    .where(
      and(
        eq(passwordResets.token, hashToken(token)),
        eq(passwordResets.used, false),
        gt(passwordResets.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return rows.length > 0;
}
