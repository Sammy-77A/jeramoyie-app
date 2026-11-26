import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePaidMember } from "@/lib/auth";
import { getMemberSummary, normalLoanLimit } from "@/lib/finance-summary";
import { listLoansForMember, loanVoteCounts } from "@/lib/services/loans";
import { initiateCollection, repayableLoans } from "@/lib/services/payments";
import { amountSchema, formToObject } from "@/lib/validation";
import { collectionsAvailable } from "@/lib/payments";
import { formatKes } from "@/lib/money";
import { Card, Empty, Money, PageHeader, Status, Table, buttonClass, buttonOutlineClass, inputClass, labelClass } from "@/components/ui";

export const metadata = { title: "Loans" };

async function repayAction(formData: FormData) {
  "use server";
  const member = await requirePaidMember();
  const data = formToObject(formData);
  try {
    const amount = amountSchema.parse(data.amount);
    const loanId = Number(data.loanId);
    await initiateCollection({ memberId: member.id, phone: member.phone, amount, purpose: "loan_repayment", loanId });
    redirect(`/loans?sent=1`);
  } catch (error) {
    redirect(`/loans?error=${encodeURIComponent(error instanceof Error ? error.message : "Payment failed")}`);
  }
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

      {params.error ? <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{params.error}</p> : null}
      {params.sent ? (
        <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">
          Check your phone and approve the M-Pesa prompt to complete the repayment.
        </p>
      ) : null}
      {params.applied ? (
        <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">
          Application submitted. It needs {params.applied} approvals from the committee.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card title="Outstanding">
          <p className="text-2xl font-bold text-gray-900">{formatKes(summary.totalLoanOutstanding)}</p>
        </Card>
        <Card title="Normal book">
          <p className="text-2xl font-bold text-gray-900">{formatKes(summary.loanOutstanding.normal)}</p>
        </Card>
        <Card title="Table banking book">
          <p className="text-2xl font-bold text-gray-900">{formatKes(summary.loanOutstanding.table_banking)}</p>
        </Card>
      </div>

      <Card title="Your loans">
        {loans.length === 0 ? (
          <Empty>No loan applications yet.</Empty>
        ) : (
          <Table head={["Applied", "Book", "Amount", "Balance", "Status", "Votes", ""]}>
            {loans.map((loan) => {
              const v = votes.get(loan.id) ?? { approve: 0, reject: 0 };
              return (
                <tr key={loan.id}>
                  <td className="py-2 pr-4 text-gray-600">
                    {new Date(loan.requestedAt).toLocaleDateString("en-KE")}
                  </td>
                  <td className="py-2 pr-4 capitalize text-gray-700">{loan.type.replace("_", " ")}</td>
                  <td className="py-2 pr-4">
                    <Money value={loan.amount} />
                  </td>
                  <td className="py-2 pr-4 text-gray-600">{formatKes(loan.balance)}</td>
                  <td className="py-2 pr-4">
                    <Status value={loan.status} />
                  </td>
                  <td className="py-2 pr-4 text-xs text-gray-500">
                    {loan.status === "pending" ? `${v.approve}✓ / ${v.reject}✕` : "—"}
                  </td>
                  <td className="py-2 text-right">
                    <Link href={`/loans/${loan.id}`} className="text-sm font-medium text-brand-700 hover:underline">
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
            <p className="text-sm text-gray-600">
              M-Pesa is not connected yet, so repayments are recorded by the treasurer.
            </p>
          )}
        </Card>
      ) : null}

      <p className="text-sm text-gray-500">
        <Link href="/savings" className="font-medium text-brand-700 hover:underline">Back to savings</Link>
      </p>
    </div>
  );
}
