import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { loans, members, pendingPayments, welfareRequests } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { approvalThreshold } from "@/lib/services/loans";
import { getAllSummaries } from "@/lib/finance-summary";
import { formatKes } from "@/lib/money";
import { Card, PageHeader } from "@/components/ui";

export const metadata = { title: "Admin overview" };

export default async function AdminOverview() {
  await requireAdmin();

  const [counts, sums, summaries, threshold, recentPayments, recentWelfare] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        paid: sql<number>`sum(case when paid then 1 else 0 end)::int`,
        suspended: sql<number>`sum(case when status = 'suspended' then 1 else 0 end)::int`,
      })
      .from(members),
    db
      .select({
        active: sql<number>`sum(case when status in ('active','approved') then 1 else 0 end)::int`,
        pending: sql<number>`sum(case when status = 'pending' then 1 else 0 end)::int`,
        outstanding: sql<string>`coalesce(sum(case when status in ('active','approved') then balance else 0 end), 0)`,
      })
      .from(loans),
    getAllSummaries(),
    approvalThreshold(),
    db.select().from(pendingPayments).orderBy(desc(pendingPayments.createdAt)).limit(5),
    db.select().from(welfareRequests).where(eq(welfareRequests.status, "pending")).limit(5),
  ]);

  const savings = summaries.reduce((a, s) => a + s.normalSavingsBalance, 0);
  const shares = summaries.reduce((a, s) => a + s.tableBankingBalance, 0);
  const welfare = summaries.reduce((a, s) => a + s.welfareBalance, 0);

  const stats = [
    { label: "Members", value: String(counts[0]?.total ?? 0), note: `${counts[0]?.paid ?? 0} paid up` },
    { label: "Savings held", value: formatKes(savings) },
    { label: "Share capital", value: formatKes(shares) },
    { label: "Welfare pool", value: formatKes(welfare) },
    { label: "Loans outstanding", value: formatKes(sums[0]?.outstanding ?? 0), note: `${sums[0]?.active ?? 0} active` },
    { label: "Pending approvals", value: String(sums[0]?.pending ?? 0), note: `${threshold} votes needed` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Office" subtitle="Group position at a glance." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <Card key={s.label} title={s.label}>
            <p className="text-xl font-bold text-gray-900">{s.value}</p>
            {s.note ? <p className="mt-1 text-xs text-gray-500">{s.note}</p> : null}
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Latest payments">
          {recentPayments.length === 0 ? (
            <p className="text-sm text-gray-500">No payment attempts yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3">
                  <span className="text-gray-700">
                    {formatKes(p.amount)} · {p.paymentType.replace(/_/g, " ")}
                  </span>
                  <span className="text-xs capitalize text-gray-500">{p.status}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Welfare awaiting decision">
          {recentWelfare.length === 0 ? (
            <p className="text-sm text-gray-500">Nothing pending.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {recentWelfare.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3">
                  <span className="text-gray-700">
                    #{w.memberId} · {formatKes(w.amountRequested)}
                  </span>
                  <Link href="/admin/welfare" className="text-xs font-medium text-brand-700 hover:underline">
                    Review
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
