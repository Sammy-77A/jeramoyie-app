"use client";

import Link from "next/link";
import { buttonClass, buttonOutlineClass } from "@/components/ui";

/**
 * Catches failures inside the signed-in app. The shell stays, the page body
 * becomes this, and the member can retry without losing their session.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl py-10">
      <p className="jm-eyebrow">Something broke</p>
      <h1 className="jm-display mt-3 text-3xl">This page could not finish loading.</h1>
      <p className="mt-4 text-sm leading-relaxed text-body">
        The server hit a problem while collecting your figures. Nothing was changed by the attempt — no money
        moved, no record was written half-way. Try again in a moment.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={buttonClass}>
          Try again
        </button>
        <Link href="/dashboard" className={buttonOutlineClass}>
          Back to dashboard
        </Link>
      </div>

      <div className="mt-8 border-t border-line pt-4">
        <p className="text-xs leading-relaxed text-muted">
          If it keeps happening, quote this reference to an office bearer so they can find it in the logs.
        </p>
        <p className="jm-numeric mt-2 text-xs text-ink">{error.digest ?? "no reference"}</p>
      </div>
    </div>
  );
}
