import Link from "next/link";
import { buttonClass, buttonOutlineClass } from "@/components/ui";

export const metadata = { title: "Page not found" };

export default function NotFound() {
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

        <p className="jm-eyebrow mt-8">Error 404</p>
        <h1 className="jm-display mt-3 text-3xl sm:text-4xl">That page is not on the books.</h1>
        <p className="mt-4 text-sm leading-relaxed text-body">
          Nothing sits at this address. If you followed a link from an email, it may have expired — reset links
          last one hour. Otherwise, start again from your dashboard.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/dashboard" className={buttonClass}>
            Go to dashboard
          </Link>
          <Link href="/" className={buttonOutlineClass}>
            Home page
          </Link>
        </div>

        <p className="mt-8 border-t border-line pt-4 text-xs text-muted">
          Looking for a statement, savings or a loan? Those pages are in the top bar once you are signed in.
        </p>
      </div>
    </div>
  );
}
