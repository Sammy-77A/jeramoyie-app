"use client";

import Link from "next/link";
import { useActionState } from "react";
import { forgotPasswordAction, type ForgotState } from "./actions";
import { Alert, buttonClass, inputClass, labelClass, linkClass } from "@/components/ui";

const initial: ForgotState = {};

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(forgotPasswordAction, initial);

  return (
    <>
      <p className="jm-eyebrow">Member access</p>
      <h1 className="jm-display mt-2 text-2xl">Reset your password</h1>
      <p className="mt-2 text-sm text-body">
        We will email a link to the address on your account. It works once and expires in an hour.
      </p>

      {state.error ? (
        <div className="mt-5">
          <Alert tone="error">{state.error}</Alert>
        </div>
      ) : null}
      {state.sent ? (
        <div className="mt-5 space-y-3">
          <Alert tone="success">{state.note}</Alert>
          <p className="text-xs leading-relaxed text-muted">
            No email on your account? Ask an office bearer to reset it at the meeting — they can set a
            temporary password from the office console.
          </p>
        </div>
      ) : (
        <form action={action} className="mt-7 space-y-5">
          <div>
            <label htmlFor="identifier" className={labelClass}>
              Phone or email
            </label>
            <input
              id="identifier"
              name="identifier"
              autoComplete="username"
              required
              className={inputClass}
              placeholder="0712 345 678"
            />
          </div>
          <button type="submit" disabled={pending} className={`${buttonClass} w-full`}>
            {pending ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}

      <p className="mt-6 border-t border-line pt-5 text-sm text-body">
        Remembered it? <Link href="/login" className={linkClass}>Back to sign in</Link>
      </p>
    </>
  );
}
