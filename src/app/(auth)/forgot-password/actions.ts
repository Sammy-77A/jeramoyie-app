"use server";

import { requestPasswordReset } from "@/lib/services/password-reset";
import { messageOf } from "@/lib/errors";
import { callerIp, isRateLimited, recordAttempt } from "@/lib/rate-limit";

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

  // A reset request sends mail and touches the account, so it is worth
  // throttling. The answer stays uniform: a throttled caller learns nothing
  // about whether the account exists.
  const ip = await callerIp();
  const key = identifier.toLowerCase();
  if (
    (await isRateLimited("password_reset_identifier", key, 5, 60)) ||
    (await isRateLimited("password_reset_ip", ip, 10, 60))
  ) {
    return {
      sent: true,
      note: "If that account has an email on file, a reset link is on its way. It expires in 60 minutes.",
    };
  }
  await recordAttempt("password_reset_identifier", key);
  await recordAttempt("password_reset_ip", ip);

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
