"use server";

import { redirect } from "next/navigation";
import { passwordProblems } from "@/lib/password";
import { resetPassword, resetTokenValid } from "@/lib/services/password-reset";
import { messageOf } from "@/lib/errors";

export type ResetState = { error?: string };

export async function resetPasswordAction(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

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
