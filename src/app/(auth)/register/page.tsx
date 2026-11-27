"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction, type RegisterState } from "./actions";
import { buttonClass, inputClass, labelClass, linkClass } from "@/components/ui";

const initialState: RegisterState = {};

export default function RegisterPage() {
  const [state, formAction, pending] = useActionState(registerAction, initialState);
  const err = (key: string) =>
    state.fieldErrors?.[key] ? <p className="mt-1 text-xs text-accent-600">{state.fieldErrors[key]}</p> : null;

  return (
    <>
      <p className="jm-eyebrow">New membership</p>
      <h1 className="jm-display mt-2 text-2xl">Join Jeramoyie</h1>
      <p className="mt-2 text-sm text-body">
        Your account unlocks once the registration fee is recorded by the office.
      </p>

      <form action={formAction} className="mt-7 space-y-5">
        {state.error ? (
          <p role="alert" className="border border-line border-l-[3px] border-l-accent-600 bg-accent-50 px-4 py-3 text-sm text-accent-700">
            {state.error}
          </p>
        ) : null}

        <div>
          <label htmlFor="name" className={labelClass}>Full name</label>
          <input id="name" name="name" required autoComplete="name" className={inputClass} />
          {err("name")}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="nationalId" className={labelClass}>National ID</label>
            <input id="nationalId" name="nationalId" inputMode="numeric" required className={inputClass} />
            {err("nationalId")}
          </div>
          <div>
            <label htmlFor="phone" className={labelClass}>Phone</label>
            <input id="phone" name="phone" inputMode="tel" required placeholder="0712 345 678" className={inputClass} />
            {err("phone")}
          </div>
        </div>

        <div>
          <label htmlFor="email" className={labelClass}>Email (optional)</label>
          <input id="email" name="email" type="email" autoComplete="email" className={inputClass} />
          {err("email")}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="password" className={labelClass}>Password</label>
            <input id="password" name="password" type="password" required autoComplete="new-password" className={inputClass} />
            {err("password")}
          </div>
          <div>
            <label htmlFor="confirmPassword" className={labelClass}>Confirm</label>
            <input id="confirmPassword" name="confirmPassword" type="password" required autoComplete="new-password" className={inputClass} />
            {err("confirmPassword")}
          </div>
        </div>

        <button type="submit" disabled={pending} className={`${buttonClass} w-full`}>
          {pending ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-6 border-t border-line pt-5 text-sm text-body">
        Already a member? <Link href="/login" className={linkClass}>Sign in</Link>
      </p>
    </>
  );
}
