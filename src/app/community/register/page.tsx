"use client";

import Link from "next/link";
import { useActionState } from "react";
import { communityRegisterAction, type CommunityRegisterState } from "./actions";
import { buttonClass, inputClass, labelClass } from "@/components/ui";

const initial: CommunityRegisterState = {};

export default function CommunityRegisterPage() {
  const [state, action, pending] = useActionState(communityRegisterAction, initial);
  const err = (k: string) =>
    state.fieldErrors?.[k] ? <p className="mt-1 text-xs text-accent-600">{state.fieldErrors[k]}</p> : null;

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[520px]">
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
              <p className="jm-eyebrow">New customer</p>
              <h1 className="jm-display mt-2 text-2xl">Create an account</h1>
              <p className="mt-2 text-sm text-body">Open a savings book and apply for community loans.</p>

              <form action={action} className="mt-7 space-y-5">
                {state.error ? (
                  <p className="border border-line border-l-[3px] border-l-accent-600 bg-accent-50 px-4 py-3 text-sm text-accent-700">
                    {state.error}
                  </p>
                ) : null}
                <div>
                  <label htmlFor="name" className={labelClass}>Full name</label>
                  <input id="name" name="name" required className={inputClass} />
                  {err("name")}
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="nationalId" className={labelClass}>National ID</label>
                    <input id="nationalId" name="nationalId" required className={inputClass} inputMode="numeric" />
                    {err("nationalId")}
                  </div>
                  <div>
                    <label htmlFor="phone" className={labelClass}>Phone</label>
                    <input id="phone" name="phone" required className={inputClass} inputMode="tel" placeholder="0712 345 678" />
                    {err("phone")}
                  </div>
                </div>
                <div>
                  <label htmlFor="email" className={labelClass}>Email (optional)</label>
                  <input id="email" name="email" type="email" className={inputClass} />
                  {err("email")}
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="password" className={labelClass}>Password</label>
                    <input id="password" name="password" type="password" required className={inputClass} autoComplete="new-password" />
                    {err("password")}
                  </div>
                  <div>
                    <label htmlFor="confirmPassword" className={labelClass}>Confirm</label>
                    <input id="confirmPassword" name="confirmPassword" type="password" required className={inputClass} autoComplete="new-password" />
                    {err("confirmPassword")}
                  </div>
                </div>
                <button type="submit" disabled={pending} className={`${buttonClass} w-full`}>
                  {pending ? "Creating…" : "Create account"}
                </button>
              </form>

              <p className="mt-6 border-t border-line pt-5 text-sm text-body">
                Already have an account?{" "}
                <Link href="/community/login" className="font-semibold text-jade-600 hover:underline">Sign in</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
