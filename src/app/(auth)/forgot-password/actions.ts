"use server";

import { requestPasswordReset } from "@/lib/services/password-reset";
import { messageOf } from "@/lib/errors";

export type ForgotState = { sent?: boolean; error?: string; note?: string };

/**
 * Deliberately uniform: the answer is the same whether or not the account
 * exists, and whether or not it has an email on file.
 */
export async function forgotPasswordAction(
  _prev: ForgotState,
  formData: FormData,
): Promise<ForgotState> {
  const identifier = String(formData.get("identifier") ?? "").trim();
  if (identifier.length < 6) {
    return { error: "Enter your phone number or email address." };
  }

  try {
    const result = await requestPasswordReset(identifier);
    return {
      sent: true,
      note: result.emailed
        ? "If that account has an email on file, a reset link is on its way. It expires in 60 minutes."
        : "If that account has an email on file, a reset link is on its way. If it does not, an office bearer can set a new password for you at the meeting.",
    };
  } catch (error) {
    return { error: messageOf(error, "Could not start the reset. Try again in a minute.") };
  }
}
