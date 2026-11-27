import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePaidMember } from "@/lib/auth";
import { getMemberSummary, normalLoanLimit } from "@/lib/finance-summary";
import { listLoansForMember, loanVoteCounts, voteQueueCount } from "@/lib/services/loans";
import { initiateCollection, repayableLoans } from "@/lib/services/payments";
import { amountSchema, formToObject } from "@/lib/validation";
import { collectionsAvailable } from "@/lib/payments";
import { formatKes } from "@/lib/money";
import { Alert, Card, Empty, Money, PageHeader, Stat, Status, Table, buttonClass, buttonOutlineClass, inputClass, labelClass } from "@/components/ui";
import { messageOf } from "@/lib/errors";

export const metadata = { title: "Loans" };

async function repayAction(formData: FormData) {
  "use server";
  const member = await requirePaidMember();
  const data = formToObject(formData);
  let failure: string | null = null;

  try {
    const amount = amountSchema.parse(data.amount);
    const loanId = Number(data.loanId);
    await initiateCollection({ memberId: member.id, phone: member.phone, amount, purpose: "loan_repayment", loanId });
  } catch (error) {
    failure = messageOf(error, "Payment failed");
  }

  if (failure) redirect(`/loans?error=${encodeURIComponent(failure)}`);
  redirect("/loans?sent=1");
}

export default async function LoansPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string; applied?: string }>;
}) {
  const member = await requirePaidMember();
  const params = await searchParams;
  const summary = await getMemberSummary(member.id);
  const loans = await listLoansForMember(member.id);
  const votes = await loanVoteCounts(loans.map((l) => l.id));
  const active = await repayableLoans(member.id);
  const awaitingVote = await voteQueueCount(member);
  const totalRepaid = loans.reduce((sum, loan) => sum + Number(loan.amountRepaid ?? 0), 0);
  const dueLoans = loans
    .filter((loan) => loan.status === "active" && loan.dueOn)
    .sort((a, b) => String(a.dueOn).localeCompare(String(b.dueOn)));
  const nextDue = dueLoans[0]?.dueOn
    ? new Date(dueLoans[0].dueOn).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loans"
        subtitle={`Your normal borrowing limit is ${formatKes(normalLoanLimit(summary))}.`}
        action={
          <Link href="/loans/apply" className={buttonClass}>
            Apply for a loan
          </Link>
        }
      />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.sent ? <Alert tone="success">Check your phone and approve the M-Pesa prompt.</Alert> : null}
      {params.applied ? (
        <Alert tone="success">
          Application submitted. It needs {params.applied} approvals from the committee.
        </Alert>
      ) : null}

      {awaitingVote > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-4 border border-line border-l-[3px] border-l-accent-600 bg-surface px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-ink">
              {awaitingVote} loan application{awaitingVote === 1 ? "" : "s"} need{awaitingVote === 1 ? "s" : ""} your vote
            </p>
            <p className="mt-1 text-xs text-body">
              Two thirds of paid-up native members must approve before the office can disburse.
            </p>
          </div>
          <Link href="/loans/vote" className={buttonClass}>
            Vote now
          </Link>
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-3">
        <Stat
          label="Outstanding"
          value={formatKes(summary.totalLoanOutstanding)}
          note={nextDue ? `Next due ${nextDue}` : "Nothing due right now"}
          tone={summary.totalLoanOutstanding > 0 ? "accent" : "default"}
          accent={summary.totalLoanOutstanding > 0}
        />
        <Stat label="Borrowing limit" value={formatKes(normalLoanLimit(summary))} note="Twice your normal savings" />
        <Stat
          label="Repaid to date"
          value={formatKes(totalRepaid)}
          note={`${loans.length} application${loans.length === 1 ? "" : "s"} on record`}
          tone="jade"
        />
      </div>

      <Card title="Your loans">
        {loans.length === 0 ? (
          <Empty>No loan applications yet.</Empty>
        ) : (
          <Table head={["Applied", "Book", "Amount", "Balance", "Due", "Status", ""]}>
            {loans.map((loan) => {
              const v = votes.get(loan.id) ?? { approve: 0, reject: 0 };
              return (
                <tr key={loan.id}>
                  <td className="py-2 pr-4 text-body">
                    {new Date(loan.requestedAt).toLocaleDateString("en-KE")}
                  </td>
                  <td className="py-2 pr-4 capitalize text-body">{loan.type.replace("_", " ")}</td>
                  <td className="py-2 pr-4">
                    <Money value={loan.amount} />
                  </td>
                  <td className="py-2 pr-4 text-body">{formatKes(loan.balance)}</td>
                  <td className="py-2 pr-4 text-body">
                    {loan.dueOn ? new Date(loan.dueOn).toLocaleDateString("en-KE") : "—"}
                  </td>
                  <td className="py-2 pr-4">
                    <Status value={loan.status} />
                    {loan.status === "pending" ? (
                      <span className="ml-2 text-[0.65rem] text-muted">{v.approve}✓ / {v.reject}✕</span>
                    ) : null}
                  </td>
                  <td className="py-2 text-right">
                    <Link href={`/loans/${loan.id}`} className="text-sm font-medium text-accent-600 hover:underline">
                      View
                    </Link>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {active.length > 0 ? (
        <Card title="Repay a loan" subtitle={collectionsAvailable() ? "Pay from your phone" : "Ask the treasurer to record a cash payment."}>
          {collectionsAvailable() ? (
            <form action={repayAction} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <div>
                <label className={labelClass} htmlFor="loanId">Loan</label>
                <select id="loanId" name="loanId" className={inputClass}>
                  {active.map((l) => (
                    <option key={l.id} value={l.id}>
                      #{l.id} · {l.type.replace("_", " ")} · {formatKes(l.balance)} left
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="amount">Amount (KSh)</label>
                <input id="amount" name="amount" inputMode="decimal" required className={inputClass} />
              </div>
              <button type="submit" className={buttonClass}>Pay</button>
            </form>
          ) : (
            <div className="flex flex-wrap items-end justify-between gap-4">
              <p className="max-w-xl text-sm leading-relaxed text-body">
                Online collection is not switched on, so the treasurer records repayments at the meeting or
                on M-Pesa. Open a loan to see every instalment already credited.
              </p>
              <Link href={`/loans/${active[0].id}`} className={buttonOutlineClass}>
                View repayment history
              </Link>
            </div>
          )}
        </Card>
      ) : null}

      <p className="text-sm text-muted">
        <Link href="/savings" className="font-medium text-accent-600 hover:underline">Back to savings</Link>
      </p>
    </div>
  );
}
