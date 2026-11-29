import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getMemberSummary, normalLoanLimit } from "@/lib/finance-summary";
import { listLoansForMember, LOAN_LABELS, type LoanType } from "@/lib/services/loans";
import { memberWeekly, recentSavings, recentShares } from "@/lib/services/ledger";
import { welfareBalance, welfareRequestsForMember, WELFARE_LABELS } from "@/lib/services/welfare";
import { attendanceTotals } from "@/lib/services/meetings";
import { formatKes } from "@/lib/money";
import {
  Alert,
  Card,
  Empty,
  PageHeader,
  Stat,
  Status,
  Table,
  buttonOutlineClass,
} from "@/components/ui";

export const metadata = { title: "Member" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dateOf = (value: string | Date | null | undefined) => {
  if (!value) return "—";
  const d = new Date(value);
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export default async function AdminMemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const memberId = Number(id);
  if (!Number.isFinite(memberId)) notFound();

  const [member] = await db.select().from(members).where(eq(members.id, memberId)).limit(1);
  if (!member) notFound();

  const [summary, welfare, savings, shares, weekly, loans, requests, attendance] = await Promise.all([
    getMemberSummary(member.id),
    welfareBalance(member.id),
    recentSavings(member.id, 15),
    recentShares(member.id, 10),
    memberWeekly(member.id),
    listLoansForMember(member.id),
    welfareRequestsForMember(member.id),
    attendanceTotals(member.id),
  ]);

  const held = summary.normalSavingsBalance + summary.tableBankingBalance + welfare;
  const paidWeeks = weekly.filter((w) => w.status === "paid").length;

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        title={member.name}
        subtitle={`${member.phone} · ID ${member.nationalId} · joined ${dateOf(member.joinedDate)} · ${member.role}`}
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <a href={`/admin/members/${member.id}/pdf`} className={buttonOutlineClass}>
              Download PDF
            </a>
            <Link href="/admin/members" className={buttonOutlineClass}>
              All members
            </Link>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <Status value={member.status} />
        <Status value={member.paid ? "paid" : "pending"} />
        {member.isAdmin ? (
          <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-accent-600">Office bearer</span>
        ) : null}
        <span className="text-xs text-muted">{member.email ?? "no email on file"}</span>
      </div>

      {!member.paid ? (
        <Alert tone="warning">
          Registration fee not recorded, so this member cannot use savings, loans or welfare yet. Mark it paid
          from the members list once the fee is in.
        </Alert>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Normal savings" value={formatKes(summary.normalSavingsBalance)} note="Withdrawable with notice" />
        <Stat label="Table banking" value={formatKes(summary.tableBankingBalance)} note="Share capital" />
        <Stat label="Welfare" value={formatKes(welfare)} note={`${paidWeeks} week${paidWeeks === 1 ? "" : "s"} contributed`} tone="jade" />
        <Stat
          label="Loans outstanding"
          value={formatKes(summary.totalLoanOutstanding)}
          note={summary.totalLoanOutstanding > 0 ? "Repayable to the group" : "No active loans"}
          tone={summary.totalLoanOutstanding > 0 ? "accent" : "default"}
        />
      </div>

      <Card title="Position" subtitle={`Held ${formatKes(held)} · borrowing limit ${formatKes(normalLoanLimit(summary))}`}>
        <div className="grid gap-5 sm:grid-cols-3">
          {[
            ["Held with the group", formatKes(held), "Savings + shares + welfare"],
            ["Net position", formatKes(held - summary.totalLoanOutstanding), "Held minus loans"],
            [
              "Meetings attended",
              `${attendance.present + attendance.late}`,
              `${attendance.absent} absent · ${attendance.excused} excused`,
            ],
          ].map(([label, value, note]) => (
            <div key={label}>
              <p className="jm-label">{label}</p>
              <p className="jm-numeric mt-1 text-xl font-light text-ink">{value}</p>
              <p className="mt-1 text-xs text-muted">{note}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Identity" subtitle="What the register holds for this member.">
        <dl className="grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["National ID", member.nationalId],
            ["Phone", member.phone],
            ["Email", member.email ?? "none on file"],
            ["Joined", dateOf(member.joinedDate)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="jm-label">{label}</dt>
              <dd className="jm-numeric mt-1 text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="Loans" subtitle="Every application, whatever the book.">
        {loans.length === 0 ? (
          <Empty>No loans on record.</Empty>
        ) : (
          <Table
            head={[
              "Applied",
              "Book",
              { label: "Amount", align: "right" },
              { label: "Repaid", align: "right" },
              { label: "Balance", align: "right" },
              "Due on",
              "Status",
            ]}
          >
            {loans.map((loan) => (
              <tr key={loan.id}>
                <td className="py-2 pr-4 text-body">{dateOf(loan.requestedAt)}</td>
                <td className="py-2 pr-4 text-body">{LOAN_LABELS[loan.type as LoanType] ?? loan.type}</td>
                <td className="jm-numeric py-2 pr-4 text-right text-ink">{formatKes(loan.amount)}</td>
                <td className="jm-numeric py-2 pr-4 text-right text-body">{formatKes(loan.amountRepaid)}</td>
                <td className="jm-numeric py-2 pr-4 text-right text-ink">{formatKes(loan.balance)}</td>
                <td className="py-2 pr-4 text-body">{dateOf(loan.dueOn)}</td>
                <td className="py-2"><Status value={loan.status} /></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Savings activity" subtitle="Most recent fifteen rows.">
        {savings.length === 0 ? (
          <Empty>Nothing recorded yet.</Empty>
        ) : (
          <Table head={["Date", "Type", { label: "Amount", align: "right" }, { label: "Balance", align: "right" }, "Note"]}>
            {savings.map((row) => (
              <tr key={row.id}>
                <td className="py-2 pr-4 text-body">{dateOf(row.transactionDate)}</td>
                <td className="py-2 pr-4 capitalize text-body">{row.transactionType}</td>
                <td className={`jm-numeric py-2 pr-4 text-right ${row.transactionType === "deposit" ? "text-jade-600" : "text-accent-600"}`}>
                  {formatKes(row.amount)}
                </td>
                <td className="jm-numeric py-2 pr-4 text-right text-body">{formatKes(row.balanceAfter ?? 0)}</td>
                <td className="py-2 text-muted">{row.description ?? "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Shares and welfare">
          <div className="space-y-4 text-sm">
            <div>
              <p className="jm-label">Table banking shares</p>
              {shares.length === 0 ? (
                <p className="mt-2 text-muted">Nothing recorded.</p>
              ) : (
                <ul className="mt-2 divide-y divide-line">
                  {shares.map((row) => (
                    <li key={row.id} className="flex items-center justify-between py-2">
                      <span className="text-body">{dateOf(row.transactionDate)}</span>
                      <span className="jm-numeric text-ink">{formatKes(row.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="jm-label">Welfare requests</p>
              {requests.length === 0 ? (
                <p className="mt-2 text-muted">No requests.</p>
              ) : (
                <ul className="mt-2 divide-y divide-line">
                  {requests.map((request) => (
                    <li key={request.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="text-body">
                        {WELFARE_LABELS[request.requestType] ?? request.requestType} · {formatKes(request.amountRequested)}
                      </span>
                      <Status value={request.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>

        <Card title="Weekly contributions" subtitle={`${paidWeeks} paid · ${weekly.length - paidWeeks} outstanding`}>
          {weekly.length === 0 ? (
            <Empty>Nothing recorded yet.</Empty>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {weekly.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-body">
                    Week {row.weekNumber} · {row.year}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="jm-numeric text-ink">{formatKes(row.amount)}</span>
                    <Status value={row.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <p className="text-xs text-muted">
        Need to change something? Status, fee and password actions live on the{" "}
        <Link href="/admin/members" className="font-semibold text-accent-600 hover:underline">
          members list
        </Link>
        .
      </p>
    </div>
  );
}
