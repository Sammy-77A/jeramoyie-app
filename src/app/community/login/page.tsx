"use client";

import Link from "next/link";
import { useActionState } from "react";
import { communityLoginAction, type CommunityLoginState } from "./actions";

const initial: CommunityLoginState = {};

export default function CommunityLoginPage() {
  const [state, action, pending] = useActionState(communityLoginAction, initial);
  const field =
    "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4 py-12">
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Jeramoyie Community</p>
        <h1 className="mt-2 text-xl font-bold text-gray-900">Sign in</h1>
        <p className="mt-1 text-sm text-gray-600">Save with us and borrow from the community book.</p>

        <form action={action} className="mt-6 space-y-4">
          {state.error ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
          ) : null}
          <div>
            <label htmlFor="identifier" className="block text-sm font-medium text-gray-700">Phone</label>
            <input id="identifier" name="identifier" required className={field} autoComplete="username" />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
            <input id="password" name="password" type="password" required className={field} autoComplete="current-password" />
          </div>
          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {pending ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-5 text-sm text-gray-600">
          New here?{" "}
          <Link href="/community/register" className="font-medium text-brand-700 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
      <Link href="/" className="mt-6 text-center text-xs text-gray-500 hover:underline">
        Back to Jeramoyie
      </Link>
    </main>
  );
}
