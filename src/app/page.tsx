import Link from "next/link";

const FEATURES = [
  {
    title: "Member portal",
    body: "Two savings books, table banking shares, welfare contributions, weekly contributions and loans — all with a statement you can print.",
    href: "/login",
    cta: "Sign in as a member",
  },
  {
    title: "Office console",
    body: "Approve loans by committee vote, record cash received at the meeting, run the yearly dividend and keep an audit trail of every action.",
    href: "/login",
    cta: "Office bearers sign in",
  },
  {
    title: "Community book",
    body: "A separate lending book for non-members: open a savings account, apply for a product and repay on a schedule.",
    href: "/community/login",
    cta: "Community sign in",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-brand-700">Jeramoyie</span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-400 sm:inline">
              Savings &amp; Credit
            </span>
          </Link>
          <nav aria-label="Main" className="ml-auto flex items-center gap-1">
            <Link
              href="/community/login"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-brand-50 hover:text-brand-700"
            >
              Community
            </Link>
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
            >
              Member sign in
            </Link>
            <Link
              href="/register"
              className="ml-1 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              Join
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        <section className="py-16 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Member-owned</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
            Savings, loans and welfare for our community.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-gray-600">
            Jeramoyie keeps the books for a savings group and a community lending book in one place —
            deposits, shares, welfare, loans and dividends, with every shilling accounted for.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              Member sign in
            </Link>
            <Link
              href="/register"
              className="rounded-lg border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-800 transition hover:border-brand-500 hover:text-brand-700"
            >
              Join Jeramoyie
            </Link>
            <Link
              href="/community/login"
              className="rounded-lg border border-brand-200 px-5 py-3 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
            >
              Community sign in
            </Link>
          </div>
        </section>

        <section className="grid gap-4 pb-20 sm:grid-cols-3">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="flex flex-col rounded-xl border border-gray-200 bg-white p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{feature.title}</h2>
              <p className="mt-2 flex-1 text-sm text-gray-600">{feature.body}</p>
              <Link href={feature.href} className="mt-4 text-sm font-semibold text-brand-700 hover:underline">
                {feature.cta} →
              </Link>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-6 text-xs text-gray-500">
          <span>© {new Date().getFullYear()} Jeramoyie</span>
          <span className="ml-auto flex gap-4">
            <Link href="/login" className="hover:text-gray-900">Member sign in</Link>
            <Link href="/community/login" className="hover:text-gray-900">Community sign in</Link>
            <Link href="/register" className="hover:text-gray-900">Register</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
