import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { loanRepayments, loanVotes, members } from "@/db/schema";
import { requirePaidMember } from "@/lib/auth";
import { getLoanForMember, approvalThreshold } from "@/lib/services/loans";
import { formatKes } from "@/lib/money";
import { Card, Empty, Money, PageHeader, Status, Table, buttonOutlineClass } from "@/components/ui";

export const metadata = { title: "Loan statement" };

export default async function LoanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await requirePaidMember();
  const { id } = await params;
  const loanId = Number(id);

  let loan;
  try {
    loan = await getLoanForMember(loanId, member.id);
  } catch {
    notFound();
  }

  const [repayments, votes, threshold] = await Promise.all([
    db
      .select()
      .from(loanRepayments)
      .where(eq(loanRepayments.loanId, loan.id))
      .orderBy(desc(loanRepayments.repaymentDate)),
    db
      .select({
        vote: loanVotes.vote,
        comment: loanVotes.comment,
        votedAt: loanVotes.votedAt,
        name: members.name,
      })
      .from(loanVotes)
      .leftJoin(members, eq(members.id, loanVotes.voterId))
      .where(and(eq(loanVotes.loanId, loan.id))),
    approvalThreshold(),
  ]);

  const approvals = votes.filter((v) => v.vote === "approve").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Loan #${loan.id}`}
        subtitle={`${loan.type.replace("_", " ")} loan · applied ${new Date(loan.requestedAt).toLocaleDateString("en-KE")}`}
        action={<Link href="/loans" className={buttonOutlineClass}>All loans</Link>}
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <Card title="Amount"><p className="text-xl font-bold">{formatKes(loan.amount)}</p></Card>
        <Card title="Balance"><p className="text-xl font-bold">{formatKes(loan.balance)}</p></Card>
        <Card title="Repaid"><p className="text-xl font-bold">{formatKes(loan.amountRepaid)}</p></Card>
        <Card title="Status"><div className="pt-2"><Status value={loan.status} /></div></Card>
      </div>

      <Card title="Terms">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-gray-500">Purpose</dt><dd className="text-gray-900">{loan.purpose ?? "—"}</dd></div>
          <div><dt className="text-gray-500">Due date</dt><dd className="text-gray-900">{loan.dueOn ?? "—"}</dd></div>
          <div><dt className="text-gray-500">Disbursed on</dt><dd className="text-gray-900">{loan.disbursedOn ?? "Not yet"}</dd></div>
          <div><dt className="text-gray-500">Penalty accrued</dt><dd className="text-gray-900">{formatKes(loan.penaltyAccrued)}</dd></div>
          {loan.type === "uwezo" && loan.welfareContributionRequired ? (
            <div className="sm:col-span-2">
              <dt className="text-gray-500">Welfare contribution required</dt>
              <dd className="text-gray-900">{formatKes(loan.welfareContributionRequired)}</dd>
            </div>
          ) : null}
        </dl>
      </Card>

      {loan.status === "pending" ? (
        <Card title="Committee vote" subtitle={`${approvals} of ${threshold} approvals needed`}>
          {votes.length === 0 ? (
            <Empty>No votes recorded yet.</Empty>
          ) : (
            <Table head={["Member", "Vote", "Comment", "When"]}>
              {votes.map((v, i) => (
                <tr key={i}>
                  <td className="py-2 pr-4 text-gray-700">{v.name ?? "—"}</td>
                  <td className="py-2 pr-4 capitalize">{v.vote}</td>
                  <td className="py-2 pr-4 text-gray-600">{v.comment ?? "—"}</td>
                  <td className="py-2 text-gray-500">{new Date(v.votedAt).toLocaleDateString("en-KE")}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      ) : null}

      <Card title="Repayments">
        {repayments.length === 0 ? (
          <Empty>No repayments recorded.</Empty>
        ) : (
          <Table head={["Date", "Amount", "Method", "Reference"]}>
            {repayments.map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-4 text-gray-600">{r.repaymentDate}</td>
                <td className="py-2 pr-4"><Money value={r.amount} /></td>
                <td className="py-2 pr-4 capitalize text-gray-700">{r.paymentMethod}</td>
                <td className="py-2 text-gray-500">{r.referenceNumber ?? "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
