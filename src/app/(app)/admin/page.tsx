import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { loans, members, pendingPayments, welfareRequests } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { approvalThreshold } from "@/lib/services/loans";
import { getAllSummaries } from "@/lib/finance-summary";
import { formatKes } from "@/lib/money";
import { redirect } from "next/navigation";
import { emailConfigured } from "@/lib/env";
import { sendEmail } from "@/lib/notify";
import { Alert, buttonClass, Card, Empty, Stat, Status, inputClass, labelClass } from "@/components/ui";

export const metadata = { title: "Admin overview" };

async function sendTestEmail(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const to = String(formData.get("to") ?? "").trim();

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
    redirect(`/admin?email=${encodeURIComponent("Enter a valid address")}`);
  }

  const result = await sendEmail({
    to,
    subject: "Jeramoyie email test",
    text: `This is a test from the Jeramoyie office console.

Sent by ${admin.name}. If you can read this, notifications will reach members by email.`,
  });

  redirect(`/admin?email=${encodeURIComponent(result.ok ? "ok" : result.error ?? "failed")}`);
}

export default async function AdminOverview({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const admin = await requireAdmin();
  const params = await searchParams;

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
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <Stat key={s.label} label={s.label} value={s.value} note={s.note} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Latest payments">
          {recentPayments.length === 0 ? (
            <Empty>No payment attempts yet.</Empty>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="text-body">
                    {formatKes(p.amount)} · {p.paymentType.replace(/_/g, " ")}
                  </span>
                  <Status value={p.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Welfare awaiting decision">
          {recentWelfare.length === 0 ? (
            <Empty>Nothing pending.</Empty>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {recentWelfare.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="text-body">
                    Member #{w.memberId} · {formatKes(w.amountRequested)}
                  </span>
                  <Link href="/admin/welfare" className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-accent-600 hover:underline">
                    Review
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card
        title="Email"
        subtitle={
          emailConfigured
            ? "Resend is configured — send a test to prove delivery."
            : "Email is off until a Resend key is added to the service."
        }
      >
        {params.email ? (
          <div className="mb-4">
            <Alert tone={params.email === "ok" ? "success" : "error"}>
              {params.email === "ok" ? "Test email sent. Check the inbox (and spam) in a minute." : params.email}
            </Alert>
          </div>
        ) : null}

        {emailConfigured ? (
          <form action={sendTestEmail} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label className={labelClass} htmlFor="to">
                Send to
              </label>
              <input
                id="to"
                name="to"
                type="email"
                required
                defaultValue={admin.email ?? ""}
                placeholder="you@example.com"
                className={inputClass}
              />
            </div>
            <button type="submit" className={buttonClass}>
              Send test
            </button>
          </form>
        ) : (
          <p className="text-sm leading-relaxed text-body">
            Every notification still appears in the member&apos;s in-app feed. Add{" "}
            <span className="font-semibold text-ink">RESEND_API_KEY</span> and{" "}
            <span className="font-semibold text-ink">MAIL_FROM</span> in Render → Environment to turn email on;
            this card then offers a test send.
          </p>
        )}
      </Card>

      <Card title="Today’s jobs" subtitle="The four things the committee touches most.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/admin/finance", label: "Record money in", note: "Cash, M-Pesa and adjustments" },
            { href: "/admin/loans", label: "Approve loans", note: "Vote or disburse" },
            { href: "/admin/attendance", label: "Mark the register", note: "Present, late, excused" },
            { href: "/admin/announcements", label: "Post a notice", note: "Reaches every member" },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="group border-t border-line pt-3 transition hover:border-ink">
              <span className="block text-sm font-semibold text-ink group-hover:text-accent-600">{item.label}</span>
              <span className="mt-1 block text-xs leading-relaxed text-body">{item.note}</span>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
