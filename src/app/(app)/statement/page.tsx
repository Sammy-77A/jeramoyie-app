import Link from "next/link";
import { requirePaidMember } from "@/lib/auth";
import { getMemberSummary, normalLoanLimit } from "@/lib/finance-summary";
import { listLoansForMember, LOAN_LABELS, type LoanType } from "@/lib/services/loans";
import { memberWeekly, recentSavings, recentShares } from "@/lib/services/ledger";
import { welfareBalance } from "@/lib/services/welfare";
import { formatKes } from "@/lib/money";
import { Stat, Status, Table, buttonOutlineClass } from "@/components/ui";
import { PrintButton } from "./print-button";

export const metadata = { title: "Statement" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Fixed three-letter months keep every date on the page the same width. */
const dateOf = (value: string | Date | null | undefined) => {
  if (!value) return "—";
  const d = new Date(value);
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export default async function MemberStatementPage() {
  const member = await requirePaidMember();

  const [summary, welfare, savings, shares, weekly, loans] = await Promise.all([
    getMemberSummary(member.id),
    welfareBalance(member.id),
    recentSavings(member.id, 40),
    recentShares(member.id, 40),
    memberWeekly(member.id),
    listLoansForMember(member.id),
  ]);

  const position = summary.normalSavingsBalance + summary.tableBankingBalance + welfare;
  const issued = new Date().toLocaleDateString("en-KE", { day: "2-digit", month: "long", year: "numeric" });
  const paidWeeks = weekly.filter((w) => w.status === "paid").length;

  return (
    <div className="print-page space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="jm-eyebrow">Member statement</p>
          <h1 className="jm-display mt-2 text-3xl">{member.name}</h1>
          <p className="mt-1 text-sm text-body">
            {member.phone} · member since {dateOf(member.joinedDate)} · {member.role}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2 text-right">
          <div className="flex flex-wrap justify-end gap-2">
            <a href="/statement/pdf" className={buttonOutlineClass}>
              Download PDF
            </a>
            <PrintButton />
          </div>
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">Issued {issued}</p>
          <p className="text-xs text-muted">
            <Link href="/dashboard" className="print:hidden hover:text-ink">Back to dashboard</Link>
          </p>
        </div>
      </header>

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

      <section className="jm-block">
        <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-6 py-4">
          <h2 className="text-base font-semibold tracking-tight text-ink">Position</h2>
          <p className="text-xs text-muted">Borrowing limit {formatKes(normalLoanLimit(summary))}</p>
        </header>
        <div className="px-6 py-5">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="jm-label">Held with the group</dt>
              <dd className="jm-numeric mt-1 text-xl font-light text-ink">{formatKes(position)}</dd>
              <dd className="mt-1 text-xs text-muted">Savings plus shares plus welfare</dd>
            </div>
            <div>
              <dt className="jm-label">Net position after loans</dt>
              <dd className={`jm-numeric mt-1 text-xl font-light ${position - summary.totalLoanOutstanding < 0 ? "text-accent-600" : "text-jade-600"}`}>
                {formatKes(position - summary.totalLoanOutstanding)}
              </dd>
              <dd className="mt-1 text-xs text-muted">
                Less {formatKes(summary.totalLoanOutstanding)} still owed on loans
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="jm-block">
        <header className="border-b border-line px-6 py-4">
          <h2 className="text-base font-semibold tracking-tight text-ink">Loans</h2>
        </header>
        <div className="px-6 py-5">
          {loans.length === 0 ? (
            <p className="text-sm text-muted">No loans on record.</p>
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
        </div>
      </section>

      <section className="jm-block">
        <header className="border-b border-line px-6 py-4">
          <h2 className="text-base font-semibold tracking-tight text-ink">Savings activity</h2>
        </header>
        <div className="px-6 py-5">
          {savings.length === 0 ? (
            <p className="text-sm text-muted">Nothing recorded yet.</p>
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
        </div>
      </section>

      <section className="jm-block">
        <header className="border-b border-line px-6 py-4">
          <h2 className="text-base font-semibold tracking-tight text-ink">Shares and weekly contributions</h2>
        </header>
        <div className="grid gap-6 px-6 py-5 lg:grid-cols-2">
          <div>
            <p className="jm-label">Table banking shares</p>
            {shares.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Nothing recorded yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line text-sm">
                {shares.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-body">{dateOf(row.transactionDate)}</span>
                    <span className="jm-numeric text-ink">{formatKes(row.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="jm-label">Weekly contributions this year</p>
            {weekly.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Nothing recorded yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line text-sm">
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
          </div>
        </div>
      </section>

      <p className="text-xs leading-relaxed text-muted">
        Generated by Jeramoyie for {member.name}. Figures reflect the records held by the office on {issued} and
        are not a demand for payment. Keep this statement for your records; ask an office bearer to correct
        anything that looks wrong.
      </p>

      <div className="print:hidden">
        <Link href="/dashboard" className={buttonOutlineClass}>
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
