import Link from "next/link";
import { signOutAction } from "@/app/(app)/actions";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/savings", label: "Savings" },
  { href: "/loans", label: "Loans" },
  { href: "/welfare", label: "Welfare" },
  { href: "/profile", label: "Profile" },
];

export function AppShell({
  member,
  children,
}: {
  member: { name: string; role: string; isAdmin: boolean };
  children: React.ReactNode;
}) {
  const firstName = member.name.split(" ")[0];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
          <Link href="/dashboard" className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-brand-700">Jeramoyie</span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-400 sm:inline">
              Member
            </span>
          </Link>

          <nav aria-label="Main" className="ml-auto hidden items-center gap-1 sm:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-brand-50 hover:text-brand-700"
              >
                {item.label}
              </Link>
            ))}
            {member.isAdmin ? (
              <Link
                href="/admin"
                className="rounded-lg px-3 py-1.5 text-sm font-semibold text-accent-600 transition hover:bg-amber-50"
              >
                Admin
              </Link>
            ) : null}
          </nav>

          <div className="ml-auto flex items-center gap-3 sm:ml-4">
            <span className="hidden text-sm text-gray-600 sm:inline">
              {firstName}
              {member.role && member.role !== "Member" ? (
                <span className="ml-1 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700">
                  {member.role}
                </span>
              ) : null}
            </span>
            <form action={signOutAction}>
              <button
                type="submit"
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:border-gray-300 hover:text-gray-900"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>

        <nav aria-label="Main (small screens)" className="flex gap-1 overflow-x-auto px-4 pb-2 sm:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-brand-50 hover:text-brand-700"
            >
              {item.label}
            </Link>
          ))}
          {member.isAdmin ? (
            <Link href="/admin" className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold text-accent-600">
              Admin
            </Link>
          ) : null}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
