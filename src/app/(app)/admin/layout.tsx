import { requireAdmin } from "@/lib/auth";
import { AdminTabs } from "@/components/admin-tabs";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const firstName = admin.name.split(" ")[0];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="jm-eyebrow">Office console</p>
          <h1 className="jm-display mt-2 text-3xl sm:text-[2.2rem]">The books, {firstName}</h1>
          <p className="mt-2 text-sm text-body">
            Signed in as {admin.role}. Every money and membership action is recorded in the audit log.
          </p>
        </div>
        <p className="border border-line bg-surface px-4 py-2 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-muted">
          Restricted access
        </p>
      </div>

      <AdminTabs />
      {children}
    </div>
  );
}
