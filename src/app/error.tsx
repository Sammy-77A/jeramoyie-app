"use client";

import Link from "next/link";
import { buttonClass, buttonOutlineClass } from "@/components/ui";

/** Root boundary: used by the public pages (landing, sign in, pending fee). */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-16">
      <div className="jm-block w-full max-w-xl px-8 py-10 sm:px-10">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center bg-accent-600 text-lg font-semibold text-white">
            J
          </span>
          <span className="leading-tight">
            <span className="block text-[0.95rem] font-semibold tracking-tight text-ink">Jeramoyie</span>
            <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-muted">
              Savings &amp; Credit
            </span>
          </span>
        </div>

        <p className="jm-eyebrow mt-8">Something broke</p>
        <h1 className="jm-display mt-3 text-3xl sm:text-4xl">This page could not finish loading.</h1>
        <p className="mt-4 text-sm leading-relaxed text-body">
          A problem on our side stopped the page half-way. No money moved and no record was written. Try once
          more; if it fails again, wait a minute and come back.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={reset} className={buttonClass}>
            Try again
          </button>
          <Link href="/" className={buttonOutlineClass}>
            Home page
          </Link>
        </div>

        <p className="mt-8 border-t border-line pt-4 text-xs leading-relaxed text-muted">
          If you were signing in, nothing about your account changed. Reference{" "}
          <span className="jm-numeric text-ink">{error.digest ?? "none"}</span>.
        </p>
      </div>
    </div>
  );
}
