import Link from "next/link";
import { requireCustomer } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { readTheme } from "@/lib/theme-server";
import { customerSignOut } from "./actions";

export default async function CommunityPortalLayout({ children }: { children: React.ReactNode }) {
  const customer = await requireCustomer();
  const theme = await readTheme();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1020px] items-center gap-4 px-4 py-3 sm:px-6">
          <Link href="/community" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center bg-jade-600 text-sm font-semibold text-white">
              J
            </span>
            <span className="leading-tight">
              <span className="block text-[0.9rem] font-semibold tracking-tight text-ink">Jeramoyie</span>
              <span className="block text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-muted">
                Community book
              </span>
            </span>
          </Link>

          <nav aria-label="Account" className="ml-6 hidden items-center gap-1 sm:flex">
            <Link
              href="/community"
              className="px-3 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-muted transition hover:text-ink"
            >
              Overview
            </Link>
            <Link
              href="/community/statement"
              className="px-3 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-muted transition hover:text-ink"
            >
              Statement
            </Link>
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm font-semibold text-ink sm:block">
              {customer.fullName.split(" ")[0]}
            </span>
            <form action={customerSignOut}>
              <button className="border border-line px-3 py-2 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted transition hover:border-ink hover:text-ink">
                Sign out
              </button>
            </form>
          </div>
        </div>

        <nav aria-label="Account, compact" className="flex gap-1 overflow-x-auto border-t border-line px-4 py-1 sm:hidden">
          <Link href="/community" className="px-3 py-2 text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-muted">
            Overview
          </Link>
          <Link href="/community/statement" className="px-3 py-2 text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-muted">
            Statement
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-[1020px] px-4 py-8 sm:px-6 sm:py-10">{children}</main>

      <footer className="mt-10 border-t border-line bg-foot">
        <div className="mx-auto flex max-w-[1020px] flex-wrap items-center gap-3 px-4 py-4 text-[0.6rem] uppercase tracking-[0.16em] text-white/60 sm:px-6">
          <span>© {new Date().getFullYear()} Jeramoyie Community</span>
          <span className="ml-auto hidden sm:inline">Savings · Loans · Statements</span>
          <div className="ml-auto sm:ml-4">
            <ThemeToggle mode={theme} variant="footer" />
          </div>
        </div>
      </footer>
    </div>
  );
}
