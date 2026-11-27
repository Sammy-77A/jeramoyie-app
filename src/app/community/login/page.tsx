"use client";

import Link from "next/link";
import { useActionState } from "react";
import { communityLoginAction, type CommunityLoginState } from "./actions";
import { buttonClass, inputClass, labelClass } from "@/components/ui";

const initial: CommunityLoginState = {};

export default function CommunityLoginPage() {
  const [state, action, pending] = useActionState(communityLoginAction, initial);

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[430px]">
          <Link href="/" className="mb-8 flex items-center justify-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center bg-jade-600 text-lg font-semibold text-white">
              J
            </span>
            <span className="leading-tight">
              <span className="block text-lg font-semibold tracking-tight text-ink">Jeramoyie</span>
              <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-muted">
                Community book
              </span>
            </span>
          </Link>

          <div className="jm-block relative overflow-hidden">
            <span className="absolute inset-x-0 top-0 h-[3px] bg-jade-600" />
            <div className="px-8 py-9 sm:px-10">
              <p className="jm-eyebrow">Customer access</p>
              <h1 className="jm-display mt-2 text-2xl">Sign in</h1>
              <p className="mt-2 text-sm text-body">Save with us and borrow from the community book.</p>

              <form action={action} className="mt-7 space-y-5">
                {state.error ? (
                  <p className="border border-line border-l-[3px] border-l-accent-600 bg-accent-50 px-4 py-3 text-sm text-accent-700">
                    {state.error}
                  </p>
                ) : null}
                <div>
                  <label htmlFor="identifier" className={labelClass}>Phone</label>
                  <input id="identifier" name="identifier" required className={inputClass} autoComplete="username" />
                </div>
                <div>
                  <label htmlFor="password" className={labelClass}>Password</label>
                  <input id="password" name="password" type="password" required className={inputClass} autoComplete="current-password" />
                </div>
                <button type="submit" disabled={pending} className={`${buttonClass} w-full`}>
                  {pending ? "Signing in…" : "Sign in"}
                </button>
              </form>

              <p className="mt-6 border-t border-line pt-5 text-sm text-body">
                New here?{" "}
                <Link href="/community/register" className="font-semibold text-jade-600 hover:underline">
                  Create an account
                </Link>
              </p>
            </div>
          </div>

          <p className="mt-6 text-center text-[0.62rem] uppercase tracking-[0.18em] text-muted">
            <Link href="/" className="hover:text-ink">← Jeramoyie home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
