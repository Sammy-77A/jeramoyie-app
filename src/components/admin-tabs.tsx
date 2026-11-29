"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/members", label: "Members" },
  { href: "/admin/loans", label: "Loans" },
  { href: "/admin/finance", label: "Finance" },
  { href: "/admin/welfare", label: "Welfare" },
  { href: "/admin/sharing", label: "Dividends" },
  { href: "/admin/attendance", label: "Meetings" },
  { href: "/admin/announcements", label: "Notices" },
  { href: "/admin/events", label: "Events" },
  { href: "/admin/community", label: "Community" },
  { href: "/admin/audit", label: "Audit" },
];

export function AdminTabs() {
  const pathname = usePathname();

  return (
    <nav className="-mx-1 mb-8 overflow-x-auto border-b border-line" aria-label="Office sections">
      <div className="flex min-w-max gap-0.5 px-1">
        {TABS.map((tab) => {
          const active = tab.href === "/admin" ? pathname === "/admin" : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`relative whitespace-nowrap px-4 py-3 text-[0.7rem] font-semibold uppercase tracking-[0.12em] transition ${
                active
                  ? "text-accent-600 after:absolute after:inset-x-2 after:-bottom-px after:h-[2px] after:bg-accent-600 after:content-['']"
                  : "text-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
