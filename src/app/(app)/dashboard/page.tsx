import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { announcements, notifications } from "@/db/schema";
import { requirePaidMember } from "@/lib/auth";
import { getMemberSummary, normalLoanLimit, NORMAL_LOAN_CAP } from "@/lib/finance-summary";
import { attendanceTotals } from "@/lib/services/meetings";
import { formatKes } from "@/lib/money";
import { Alert, Card, Empty, Meter, PageHeader, Stat, buttonClass, buttonOutlineClass, linkClass } from "@/components/ui";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const member = await requirePaidMember();
  const [summary, attendance, latestAnnouncements, unread] = await Promise.all([
    getMemberSummary(member.id),
    attendanceTotals(member.id),
    db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(3),
    db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userType, "member"),
          eq(notifications.userId, member.id),
          eq(notifications.isRead, false),
        ),
      )
      .orderBy(desc(notifications.createdAt))
      .limit(5),
  ]);

  const limit = normalLoanLimit(summary);
  const meetings = attendance.present + attendance.late + attendance.absent + attendance.excused;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Member dashboard"
        title={`Karibu, ${member.name.split(" ")[0]}`}
        subtitle={`Member since ${new Date(member.joinedDate).toLocaleDateString("en-KE", {
          month: "long",
          year: "numeric",
        })}`}
        action={
          <Link href="/loans/apply" className={buttonClass}>
            Apply for a loan
          </Link>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Normal savings" value={formatKes(summary.normalSavingsBalance)} note="Withdrawable with notice" />
        <Stat label="Table banking" value={formatKes(summary.tableBankingBalance)} note="Share capital" />
        <Stat label="Welfare" value={formatKes(summary.welfareBalance)} note="Bereavement & emergencies" />
        <Stat
          label="Loans outstanding"
          value={formatKes(summary.totalLoanOutstanding)}
          note={summary.totalLoanOutstanding > 0 ? "Across all books" : "No active loans"}
          tone={summary.totalLoanOutstanding > 0 ? "accent" : "default"}
          accent={summary.totalLoanOutstanding > 0}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Borrowing power" subtitle={`Twice your savings, capped at ${formatKes(NORMAL_LOAN_CAP)}.`}>
          <p className="jm-numeric text-4xl font-light text-ink">{formatKes(limit)}</p>
          <div className="mt-5">
            <Meter
              value={summary.normalSavingsBalance}
              max={NORMAL_LOAN_CAP / 2}
              label={`Backed by ${formatKes(summary.normalSavingsBalance)} of savings`}
            />
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/loans/apply" className={buttonClass}>Apply</Link>
            <Link href="/savings" className={buttonOutlineClass}>Open savings book</Link>
          </div>
        </Card>

        <Card title="Attendance" subtitle="Registers recorded this year.">
          <div className="grid grid-cols-2 gap-4">
            {[
              ["Present", attendance.present],
              ["Late", attendance.late],
              ["Excused", attendance.excused],
              ["Absent", attendance.absent],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <p className="jm-numeric text-2xl font-light text-ink">{String(value)}</p>
                <p className="jm-label mt-1">{String(label)}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
            {meetings === 0
              ? "No meetings recorded yet."
              : `Recorded across ${meetings} register${meetings === 1 ? "" : "s"}.`}
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Announcements" subtitle="From the office.">
          {latestAnnouncements.length === 0 ? (
            <Empty>Nothing posted yet.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {latestAnnouncements.map((a) => (
                <li key={a.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <span className={`text-[0.6rem] font-semibold uppercase tracking-[0.16em] ${a.priority === "urgent" ? "text-accent-600" : a.priority === "important" ? "text-gold-600" : "text-muted"}`}>
                      {a.priority}
                    </span>
                    <span className="text-[0.62rem] uppercase tracking-[0.14em] text-muted">
                      {new Date(a.createdAt).toLocaleDateString("en-KE")}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-ink">{a.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-body">{a.message}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Notifications" subtitle="Only unread items are shown.">
          {unread.length === 0 ? (
            <Empty>You are all caught up.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {unread.map((n) => (
                <li key={n.id} className="py-4 first:pt-0 last:pb-0">
                  <p className="text-sm font-semibold text-ink">{n.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-body">{n.message}</p>
                  <p className="mt-1 text-[0.62rem] uppercase tracking-[0.14em] text-muted">
                    {new Date(n.createdAt).toLocaleDateString("en-KE")}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 border-t border-line pt-4 text-xs text-muted">
            <Link href="/notifications" className={linkClass}>
              All alerts and read history
            </Link>{" "}
            · manage how you are paid from <Link href="/profile" className={linkClass}>your profile</Link>.
          </p>
        </Card>
      </div>

      <Card title="Quick actions" subtitle="The four things members do most often.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/savings", label: "Savings & shares", note: "Balances, history, weekly contributions" },
            { href: "/loans/apply", label: "Apply for a loan", note: `Up to ${formatKes(limit)} on the normal book` },
            { href: "/welfare", label: "Welfare", note: "Request support or check your cover" },
            { href: "/statement", label: "Statement", note: "Print your position for the meeting" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group border-t border-line pt-3 transition hover:border-ink"
            >
              <span className="block text-sm font-semibold text-ink group-hover:text-accent-600">{item.label}</span>
              <span className="mt-1 block text-xs leading-relaxed text-body">{item.note}</span>
              <span className="mt-2 block text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">Open →</span>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
