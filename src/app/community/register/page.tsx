"use client";

import Link from "next/link";
import { useActionState } from "react";
import { communityRegisterAction, type CommunityRegisterState } from "./actions";

const initial: CommunityRegisterState = {};
const field =
  "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

export default function CommunityRegisterPage() {
  const [state, action, pending] = useActionState(communityRegisterAction, initial);
  const err = (k: string) =>
    state.fieldErrors?.[k] ? <p className="mt-1 text-xs text-red-600">{state.fieldErrors[k]}</p> : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-12">
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Jeramoyie Community</p>
        <h1 className="mt-2 text-xl font-bold text-gray-900">Create an account</h1>
        <p className="mt-1 text-sm text-gray-600">Open a savings book and apply for community loans.</p>

        <form action={action} className="mt-6 space-y-4">
          {state.error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p> : null}
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700">Full name</label>
            <input id="name" name="name" required className={field} />
            {err("name")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="nationalId" className="block text-sm font-medium text-gray-700">National ID</label>
              <input id="nationalId" name="nationalId" required className={field} inputMode="numeric" />
              {err("nationalId")}
            </div>
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-700">Phone</label>
              <input id="phone" name="phone" required className={field} inputMode="tel" placeholder="0712 345 678" />
              {err("phone")}
            </div>
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email (optional)</label>
            <input id="email" name="email" type="email" className={field} />
            {err("email")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
              <input id="password" name="password" type="password" required className={field} autoComplete="new-password" />
              {err("password")}
            </div>
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">Confirm</label>
              <input id="confirmPassword" name="confirmPassword" type="password" required className={field} autoComplete="new-password" />
              {err("confirmPassword")}
            </div>
          </div>
          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {pending ? "Creating…" : "Create account"}
          </button>
        </form>

        <p className="mt-5 text-sm text-gray-600">
          Already have an account?{" "}
          <Link href="/community/login" className="font-medium text-brand-700 hover:underline">Sign in</Link>
        </p>
      </div>
    </main>
  );
}
