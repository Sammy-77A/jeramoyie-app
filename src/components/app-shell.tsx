"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/(app)/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import type { Theme } from "@/lib/theme";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/savings", label: "Savings" },
  { href: "/loans", label: "Loans" },
  { href: "/loans/vote", label: "Vote" },
  { href: "/welfare", label: "Welfare" },
  { href: "/statement", label: "Statement" },
  { href: "/profile", label: "Profile" },
];

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppShell({
  member,
  voteCount = 0,
  unreadCount = 0,
  theme = "system",
  children,
}: {
  member: { name: string; role: string; isAdmin: boolean };
  voteCount?: number;
  unreadCount?: number;
  theme?: Theme;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/loans"
      ? pathname === "/loans" || (pathname.startsWith("/loans/") && pathname !== "/loans/vote")
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[1180px] items-center gap-6 px-4 py-3 sm:px-6">
          <Link href="/dashboard" className="flex items-center gap-3">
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

          <nav aria-label="Main" className="ml-4 hidden items-center gap-1 xl:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`relative px-3 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.12em] transition ${
                  isActive(item.href)
                    ? "text-accent-600 after:absolute after:inset-x-3 after:-bottom-[13px] after:h-[2px] after:bg-accent-600 after:content-['']"
                    : "text-muted hover:text-ink"
                }`}
              >
                {item.label}
                {item.href === "/loans/vote" && voteCount > 0 ? (
                  <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center bg-accent-600 px-1 text-[0.6rem] font-semibold text-white">
                    {voteCount}
                  </span>
                ) : null}
              </Link>
            ))}
            {member.isAdmin ? (
              <Link
                href="/admin"
                aria-current={pathname.startsWith("/admin") ? "page" : undefined}
                className={`relative px-3 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.12em] transition ${
                  pathname.startsWith("/admin")
                    ? "text-accent-600 after:absolute after:inset-x-3 after:-bottom-[13px] after:h-[2px] after:bg-accent-600 after:content-['']"
                    : "text-accent-600/80 hover:text-accent-600"
                }`}
              >
                Office
              </Link>
            ) : null}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <Link
              href="/notifications"
              aria-label={unreadCount > 0 ? `Alerts, ${unreadCount} unread` : "Alerts"}
              className={`relative flex items-center gap-2 border px-3 py-2 text-[0.65rem] font-semibold uppercase tracking-[0.14em] transition ${
                pathname.startsWith("/notifications")
                  ? "border-accent-600 text-accent-600"
                  : "border-line text-muted hover:border-ink hover:text-ink"
              }`}
            >
              <span className="hidden sm:inline">Alerts</span>
              {unreadCount > 0 ? (
                <span className="inline-flex h-4 min-w-4 items-center justify-center bg-accent-600 px-1 text-[0.6rem] font-semibold text-white">
                  {unreadCount}
                </span>
              ) : (
                <span className="sm:hidden">0</span>
              )}
            </Link>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight text-ink">{member.name}</p>
              <p className="text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-muted">{member.role}</p>
            </div>
            <span className="hidden h-10 w-10 items-center justify-center border border-line bg-canvas text-xs font-semibold tracking-wide text-ink sm:flex">
              {initials(member.name)}
            </span>
            <form action={signOutAction}>
              <button className="border border-line px-3 py-2 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted transition hover:border-ink hover:text-ink">
                Sign out
              </button>
            </form>
          </div>
        </div>

        <nav aria-label="Main, compact" className="flex gap-1 overflow-x-auto border-t border-line px-4 py-1 xl:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap px-3 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] ${
                isActive(item.href) ? "text-accent-600" : "text-muted"
              }`}
            >
              {item.label}
            </Link>
          ))}
          {member.isAdmin ? (
            <Link
              href="/admin"
              className={`whitespace-nowrap px-3 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] ${
                pathname.startsWith("/admin") ? "text-accent-600" : "text-accent-600/70"
              }`}
            >
              Office
            </Link>
          ) : null}
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-8 sm:px-6 sm:py-10 print:max-w-none print:px-0 print:py-0">{children}</main>

      <footer className="mt-10 border-t border-line bg-foot print:hidden">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-3 px-4 py-4 text-[0.65rem] uppercase tracking-[0.16em] text-white/60 sm:px-6">
          <span>© {new Date().getFullYear()} Jeramoyie</span>
          <Link href="/events" className="hover:text-white">Events</Link>
          <Link href="/constitution" className="hover:text-white">Constitution</Link>
          <span className="ml-auto hidden sm:inline">Member-owned · Every shilling accounted for</span>
          <div className="ml-auto sm:ml-4">
            <ThemeToggle mode={theme} variant="footer" />
          </div>
        </div>
      </footer>
    </div>
  );
}
