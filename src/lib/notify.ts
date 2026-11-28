import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { env, emailConfigured } from "@/lib/env";

type Recipient = {
  userType: "member" | "customer";
  userId: number;
  name: string;
  email?: string | null;
};

/**
 * Plain email send, kept separate from `notify` so the office can prove the
 * configuration works without creating a notification row.
 */
export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!emailConfigured) return { ok: false, error: "Email is not configured on this service" };

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: env.MAIL_FROM, to: input.to, subject: input.subject, text: input.text }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { ok: false, error: `Rejected (${res.status}): ${body.slice(0, 160)}` };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "network error" };
  }
}

/**
 * One notification path for the whole app: the row always lands in the in-app
 * feed, and email is best-effort. A failed email must never fail the financial
 * operation that triggered it.
 */
export async function notify(
  to: Recipient,
  title: string,
  message: string,
  type: "general" | "approval" | "rejection" | "payment" | "reminder" = "general",
): Promise<void> {
  const [row] = await db
    .insert(notifications)
    .values({
      userType: to.userType,
      userId: to.userId,
      title,
      message,
      type,
    })
    .returning({ id: notifications.id });

  if (!emailConfigured || !to.email) return;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: to.email,
        subject: title,
        text: `Hi ${to.name.split(" ")[0]},\n\n${message}\n\n— Jeramoyie`,
      }),
    });

    if (!res.ok) {
      console.warn("notification email failed", res.status, await res.text().catch(() => ""));
      return;
    }

    await db.update(notifications).set({ emailSent: true }).where(eq(notifications.id, row.id));
  } catch (error) {
    console.warn("notification email error", error);
  }
}
