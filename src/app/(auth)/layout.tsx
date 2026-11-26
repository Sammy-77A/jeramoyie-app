import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[radial-gradient(at_0%_0%,rgba(44,122,75,0.08),transparent_55%),radial-gradient(at_100%_100%,rgba(245,158,11,0.08),transparent_55%)] px-4 py-10">
      <div className="mx-auto flex max-w-md flex-col">
        <Link href="/" className="mb-8 text-center">
          <span className="text-2xl font-bold tracking-tight text-brand-700">Jeramoyie</span>
          <span className="mt-1 block text-xs font-semibold uppercase tracking-[0.25em] text-gray-500">
            Savings &amp; Credit
          </span>
        </Link>
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">{children}</div>
        <p className="mt-6 text-center text-xs text-gray-500">
          Member-owned. Every shilling accounted for.
        </p>
      </div>
    </div>
  );
}
