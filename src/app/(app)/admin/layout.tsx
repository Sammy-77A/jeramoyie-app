import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

const TABS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/members", label: "Members" },
  { href: "/admin/loans", label: "Loans" },
  { href: "/admin/finance", label: "Finance" },
  { href: "/admin/welfare", label: "Welfare" },
  { href: "/admin/sharing", label: "Dividends" },
  { href: "/admin/attendance", label: "Meetings" },
  { href: "/admin/announcements", label: "Announcements" },
  { href: "/admin/community", label: "Community" },
  { href: "/admin/audit", label: "Audit log" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
          Office bearers · {admin.role}
        </p>
      </div>

      <nav aria-label="Admin sections" className="-mx-4 flex gap-1 overflow-x-auto px-4">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-white hover:text-brand-700"
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {children}
    </div>
  );
}
