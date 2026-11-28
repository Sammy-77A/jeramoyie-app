"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";
import { buttonClass, inputClass, labelClass, linkClass } from "@/components/ui";

const initialState: LoginState = {};

export function LoginForm({ reset = false }: { reset?: boolean }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <>
      <p className="jm-eyebrow">Member access</p>
      <h1 className="jm-display mt-2 text-2xl">Sign in</h1>
      <p className="mt-2 text-sm text-body">Use the phone number or email you registered with.</p>

      {reset ? (
        <div className="mt-5">
          <p role="status" className="border border-line border-l-[3px] border-l-jade-600 bg-jade-50 px-4 py-3 text-sm text-jade-700">
            Password changed. Sign in with the new one.
          </p>
        </div>
      ) : null}

      <form action={formAction} className="mt-7 space-y-5">
        {state.error ? (
          <p role="alert" className="border border-line border-l-[3px] border-l-accent-600 bg-accent-50 px-4 py-3 text-sm text-accent-700">
            {state.error}
          </p>
        ) : null}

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

        <div>
          <label htmlFor="password" className={labelClass}>
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
          />
        </div>

        <button type="submit" disabled={pending} className={`${buttonClass} w-full`}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between border-t border-line pt-5 text-sm">
        <Link href="/forgot-password" className="text-muted transition hover:text-ink">
          Forgot password?
        </Link>
        <Link href="/register" className={linkClass}>
          Join Jeramoyie
        </Link>
      </div>
    </>
  );
}
