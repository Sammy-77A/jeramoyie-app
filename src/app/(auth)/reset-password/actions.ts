"use server";

import { redirect } from "next/navigation";
import { passwordProblems } from "@/lib/password";
import { resetPassword, resetTokenValid } from "@/lib/services/password-reset";
import { messageOf } from "@/lib/errors";
import { callerIp, isRateLimited, recordAttempt } from "@/lib/rate-limit";

export type ResetState = { error?: string };

export async function resetPasswordAction(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  // Tokens are long and single-use, but a stolen link should not be a free
  // password-guessing oracle.
  const ip = await callerIp();
  if (
    (await isRateLimited("password_reset_submit", token, 5, 60)) ||
    (await isRateLimited("password_reset_submit_ip", ip, 20, 60))
  ) {
    return { error: "Too many attempts with this link. Ask for a new one in an hour." };
  }
  await recordAttempt("password_reset_submit", token);
  await recordAttempt("password_reset_submit_ip", ip);

  if (!(await resetTokenValid(token))) {
    return { error: "This link has expired or was already used. Ask for a new one." };
  }

  const problems = passwordProblems(password);
  if (problems.length > 0) {
    return { error: `Use a password with ${problems.join(", ")}.` };
  }
  if (password !== confirm) {
    return { error: "The two passwords do not match." };
  }

  let outcome;
  try {
    outcome = await resetPassword(token, password);
  } catch (error) {
    return { error: messageOf(error, "Could not save the new password. Try again.") };
  }

  if (!outcome.ok) return { error: outcome.reason };
  redirect("/login?reset=1");
}
