import Link from "next/link";
import { buttonClass, buttonOutlineClass } from "@/components/ui";

export const metadata = { title: "Page not found" };

export default function AppNotFound() {
  return (
    <div className="mx-auto max-w-xl py-10">
      <p className="jm-eyebrow">Error 404</p>
      <h1 className="jm-display mt-3 text-3xl">That page is not on the books.</h1>
      <p className="mt-4 text-sm leading-relaxed text-body">
        The address you opened does not match a page in Jeramoyie. A loan or an application you were looking for
        may have been closed, or the link may have been mistyped.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/dashboard" className={buttonClass}>
          Back to dashboard
        </Link>
        <Link href="/savings" className={buttonOutlineClass}>
          Savings &amp; shares
        </Link>
        <Link href="/loans" className={buttonOutlineClass}>
          Loans
        </Link>
      </div>
    </div>
  );
}
