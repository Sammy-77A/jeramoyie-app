"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction, type RegisterState } from "./actions";

const initialState: RegisterState = {};

const field =
  "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

export default function RegisterPage() {
  const [state, formAction, pending] = useActionState(registerAction, initialState);
  const err = (key: string) =>
    state.fieldErrors?.[key] ? <p className="mt-1 text-xs text-red-600">{state.fieldErrors[key]}</p> : null;

  return (
    <>
      <h1 className="text-xl font-bold text-gray-900">Join Jeramoyie</h1>
      <p className="mt-1 text-sm text-gray-600">
        Membership is activated once the registration fee is received.
      </p>

      <form action={formAction} className="mt-6 space-y-4">
        {state.error ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        ) : null}

        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700">Full name</label>
          <input id="name" name="name" required autoComplete="name" className={field} />
          {err("name")}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="nationalId" className="block text-sm font-medium text-gray-700">National ID</label>
            <input id="nationalId" name="nationalId" inputMode="numeric" required className={field} />
            {err("nationalId")}
          </div>
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700">Phone</label>
            <input id="phone" name="phone" inputMode="tel" required placeholder="0712 345 678" className={field} />
            {err("phone")}
          </div>
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700">
            Email <span className="text-gray-400">(optional)</span>
          </label>
          <input id="email" name="email" type="email" autoComplete="email" className={field} />
          {err("email")}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
            <input id="password" name="password" type="password" required autoComplete="new-password" className={field} />
            {err("password")}
          </div>
          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">Confirm</label>
            <input id="confirmPassword" name="confirmPassword" type="password" required autoComplete="new-password" className={field} />
            {err("confirmPassword")}
          </div>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {pending ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-sm text-gray-600">
        Already a member?{" "}
        <Link href="/login" className="font-medium text-brand-700 hover:underline">Sign in</Link>
      </p>
    </>
  );
}
