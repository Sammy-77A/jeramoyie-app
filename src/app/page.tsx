import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { readTheme } from "@/lib/theme-server";

const ENTRIES = [
  {
    index: "01",
    title: "Member portal",
    body: "Two savings books, table banking shares, welfare and weekly contributions, loan applications and printable statements.",
    href: "/login",
    cta: "Sign in as a member",
  },
  {
    index: "02",
    title: "Office console",
    body: "Committee loan approvals, cash recorded at the meeting, yearly dividends, attendance registers and a full audit trail.",
    href: "/login",
    cta: "Office bearers sign in",
  },
  {
    index: "03",
    title: "Community book",
    body: "A separate lending book for non-members: open a savings account, apply for a product and repay on schedule.",
    href: "/community/login",
    cta: "Community sign in",
  },
];

export default async function HomePage() {
  const theme = await readTheme();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1180px] items-center gap-6 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center bg-accent-600 text-lg font-semibold text-white">
              J
            </span>
            <span className="leading-tight">
              <span className="block text-[0.95rem] font-semibold tracking-tight text-ink">Jeramoyie</span>
              <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-muted">
                Savings &amp; Credit
              </span>
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-3">
            <Link
              href="/events"
              className="px-3 py-2 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-muted transition hover:text-ink"
            >
              Events
            </Link>
            <Link
              href="/community/login"
              className="px-3 py-2 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-muted transition hover:text-ink"
            >
              Community
            </Link>
            <Link
              href="/login"
              className="px-3 py-2 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-ink transition hover:text-accent-600"
            >
              Member sign in
            </Link>
            <Link
              href="/register"
              className="ml-2 border border-accent-700 bg-accent-600 px-4 py-2.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-accent-700"
            >
              Join
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-[1180px] gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
          <div>
            <p className="jm-eyebrow">Member-owned since 2019</p>
            <h1 className="jm-display mt-4 max-w-[19ch] text-[2.5rem] leading-[1.05] text-balance sm:text-[3.4rem]">
              The books of a savings group,
              <span className="block text-accent-600">kept properly.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-body">
              Jeramoyie holds the savings, shares, welfare and lending of a community group in one ledger —
              plus a separate credit book for customers outside the group. Members see their own balances;
              office bearers see the whole position.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="border border-accent-700 bg-accent-600 px-6 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-accent-700"
              >
                Member sign in
              </Link>
              <Link
                href="/register"
                className="border border-line-strong bg-surface px-6 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-ink"
              >
                Join Jeramoyie
              </Link>
              <Link
                href="/community/login"
                className="px-2 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-accent-600 underline-offset-4 hover:underline"
              >
                Community account →
              </Link>
            </div>

          </div>

          <div className="jm-block relative self-start">
            <span className="absolute inset-x-0 top-0 h-[3px] bg-accent-600" />
            <div className="border-b border-line px-6 py-4">
              <p className="jm-label">Where would you like to go?</p>
            </div>
            <ul className="divide-y divide-line">
              {ENTRIES.map((entry) => (
                <li key={entry.index}>
                  <Link href={entry.href} className="group flex items-start gap-4 px-6 py-5 transition hover:bg-canvas">
                    <span className="jm-numeric text-xs font-semibold text-muted">{entry.index}</span>
                    <span className="flex-1">
                      <span className="block text-sm font-semibold text-ink">{entry.title}</span>
                      <span className="mt-1 block text-xs leading-relaxed text-body">{entry.body}</span>
                      <span className="mt-2 block text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-accent-600">
                        {entry.cta} →
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line">
          <dl className="mx-auto grid max-w-[1180px] grid-cols-1 border-line px-4 sm:grid-cols-3 sm:px-6">
            {[
              ["Savings, shares & welfare", "Two savings books, share capital and a welfare pool, each with its own history."],
              ["Loans on record", "Every application, vote, disbursement and repayment kept against the member."],
              ["One audit trail", "Money in, money out, and who recorded it — readable years later."],
            ].map(([label, body]) => (
              <div key={label} className="border-line py-6 sm:border-l sm:pl-6 sm:first:border-l-0 sm:first:pl-0">
                <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-accent-600">{label}</dt>
                <dd className="mt-2 max-w-xs text-sm leading-relaxed text-body">{body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-t border-line bg-surface">
          <div className="mx-auto grid max-w-[1180px] gap-8 px-4 py-14 sm:grid-cols-3 sm:px-6">
            {[
              ["Recorded, not remembered", "Every deposit, share purchase, welfare contribution and repayment writes a ledger row with the balance that followed it."],
              ["Approved by the committee", "Loans need two thirds of paid-up members, or the Loan Chairperson, and every decision is logged."],
              ["Two books, one system", "Members and community customers keep separate accounts under the same roof, with the same discipline."],
            ].map(([title, body]) => (
              <div key={title}>
                <p className="jm-rule text-sm font-semibold text-ink">{title}</p>
                <p className="mt-3 text-sm leading-relaxed text-body">{body}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="bg-foot">
          <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-6 px-4 py-12 sm:px-6">
            <div>
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-white/50">
                Membership
              </p>
              <h2 className="mt-2 max-w-xl text-2xl font-light text-white sm:text-3xl">
                Already a member, or ready to become one?
              </h2>
            </div>
            <div className="flex flex-wrap gap-3 sm:ml-auto">
              <Link href="/login" className="border border-white bg-white px-6 py-3 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-foot transition hover:bg-white/90">
                Member sign in
              </Link>
              <Link href="/register" className="border border-white/40 px-6 py-3 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-white transition hover:border-white">
                Join Jeramoyie
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-foot">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-3 px-4 py-5 text-[0.62rem] uppercase tracking-[0.16em] text-white/60 sm:px-6">
          <span>© {new Date().getFullYear()} Jeramoyie</span>
          <span className="ml-auto flex flex-wrap items-center gap-5">
            <Link href="/login" className="hover:text-white">Member sign in</Link>
            <Link href="/events" className="hover:text-white">Events</Link>
            <Link href="/community/login" className="hover:text-white">Community</Link>
            <Link href="/register" className="hover:text-white">Join</Link>
            <ThemeToggle mode={theme} variant="footer" />
          </span>
        </div>
      </footer>
    </div>
  );
}
