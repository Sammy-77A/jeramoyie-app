import Link from "next/link";
import { desc, eq, and } from "drizzle-orm";
import { db } from "@/db";
import { announcements, notifications } from "@/db/schema";
import { requirePaidMember } from "@/lib/auth";
import { getMemberSummary, normalLoanLimit } from "@/lib/finance-summary";
import { formatKes } from "@/lib/money";

export const metadata = { title: "Dashboard" };

function Stat({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: string }) {
  return (
    <div className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold ${tone ?? "text-gray-900"}`}>{value}</p>
      <p className="mt-1 text-xs text-gray-500">{note ?? " "}</p>
    </div>
  );
}

export default async function DashboardPage() {
  const member = await requirePaidMember();
  const summary = await getMemberSummary(member.id);

  const [latestAnnouncements, unread] = await Promise.all([
    db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(3),
    db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userType, "member"), eq(notifications.userId, member.id), eq(notifications.isRead, false)))
      .orderBy(desc(notifications.createdAt))
      .limit(5),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Karibu, {member.name.split(" ")[0]}</h1>
        <p className="mt-1 text-sm text-gray-600">
          Member since{" "}
          {new Date(member.joinedDate).toLocaleDateString("en-KE", { month: "long", year: "numeric" })}
        </p>
      </div>

      <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Normal savings" value={formatKes(summary.normalSavingsBalance)} />
        <Stat label="Table banking" value={formatKes(summary.tableBankingBalance)} />
        <Stat label="Welfare" value={formatKes(summary.welfareBalance)} />
        <Stat
          label="Loans outstanding"
          value={formatKes(summary.totalLoanOutstanding)}
          note={summary.totalLoanOutstanding > 0 ? "Across all books" : "No active loans"}
          tone={summary.totalLoanOutstanding > 0 ? "text-accent-600" : undefined}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Borrowing power</h2>
          <p className="mt-3 text-3xl font-bold text-brand-700">{formatKes(normalLoanLimit(summary))}</p>
          <p className="mt-1 text-sm text-gray-600">
            Normal loan limit is twice your savings, capped at {formatKes(500_000)}.
          </p>
          <Link
            href="/loans/apply"
            className="mt-4 inline-flex rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
          >
            Apply for a loan
          </Link>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Weekly contributions</h2>
          <p className="mt-3 text-3xl font-bold text-gray-900">{formatKes(summary.weeklyPaid)}</p>
          <p className="mt-1 text-sm text-gray-600">Total paid so far this year counts towards dividends.</p>
          <Link
            href="/savings"
            className="mt-4 inline-flex rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-800 transition hover:border-brand-500 hover:text-brand-700"
          >
            Open savings book
          </Link>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Announcements</h2>
          {latestAnnouncements.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">Nothing posted yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {latestAnnouncements.map((a) => (
                <li key={a.id} className="border-l-2 border-brand-200 pl-3">
                  <p className="text-sm font-semibold text-gray-900">{a.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-sm text-gray-600">{a.message}</p>
                  <p className="mt-1 text-xs text-gray-400">
                    {a.priority.toUpperCase()} Â· {new Date(a.createdAt).toLocaleDateString("en-KE")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Notifications</h2>
          {unread.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">You are all caught up.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {unread.map((n) => (
                <li key={n.id} className="border-l-2 border-accent-300 pl-3">
                  <p className="text-sm font-semibold text-gray-900">{n.title}</p>
                  <p className="mt-0.5 text-sm text-gray-600">{n.message}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
