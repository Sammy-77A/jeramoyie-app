import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { loans, members } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { castDecision, disburseLoan, approvalThreshold, loanVoteCounts, LOAN_LABELS, type LoanType } from "@/lib/services/loans";
import { logAdminAction } from "@/lib/services/audit";
import { notify } from "@/lib/notify";
import { formatKes } from "@/lib/money";
import { Alert, buttonClass, buttonOutlineClass, Card, PageHeader, Status, Table } from "@/components/ui";

export const metadata = { title: "Loans" };

async function decide(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const loanId = Number(formData.get("loanId"));
  const action = String(formData.get("action"));

  const rows = await db.select().from(loans).where(eq(loans.id, loanId)).limit(1);
  const loan = rows[0];
  if (!loan) redirect("/admin/loans?error=Loan not found");

  if (action === "disburse") {
    await disburseLoan(loanId, admin.id);
    await logAdminAction(admin.id, "Loan disbursed", `loan=${loanId}`);
    const [member] = await db.select().from(members).where(eq(members.id, loan.memberId)).limit(1);
    if (member) {
      await notify(
        { userType: "member", userId: member.id, name: member.name, email: member.email },
        "Loan disbursed",
        `Your ${LOAN_LABELS[loan.type as LoanType]} of ${formatKes(loan.amount)} has been disbursed.`,
        "approval",
      );
    }
    redirect("/admin/loans?ok=disbursed");
  }

  const vote = action === "approve" ? "approve" : "reject";
  const result = await castDecision({ loanId, admin, vote, comment: String(formData.get("comment") ?? "") });
  await logAdminAction(admin.id, `Loan vote ${vote}`, `loan=${loanId} result=${result.status}`);

  if (result.approved || result.status === "rejected") {
    const [member] = await db.select().from(members).where(eq(members.id, loan.memberId)).limit(1);
    if (member) {
      await notify(
        { userType: "member", userId: member.id, name: member.name, email: member.email },
        result.approved ? "Loan approved" : "Loan rejected",
        result.approved
          ? `Your ${LOAN_LABELS[loan.type as LoanType]} of ${formatKes(loan.amount)} was approved.`
          : `Your ${LOAN_LABELS[loan.type as LoanType]} application was rejected.`,
        result.approved ? "approval" : "rejection",
      );
    }
  }

  redirect(`/admin/loans?ok=${result.status}&votes=${result.votes}`);
}

export default async function AdminLoansPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; votes?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const rows = await db
    .select({
      loan: loans,
      memberName: members.name,
      memberPhone: members.phone,
    })
    .from(loans)
    .leftJoin(members, eq(members.id, loans.memberId))
    .orderBy(desc(loans.requestedAt))
    .limit(100);

  const counts = await loanVoteCounts(rows.map((r) => r.loan.id));
  const threshold = await approvalThreshold();

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        title="Loan approvals"
        subtitle={`${threshold} approvals auto-approve. The Loan Chairperson can approve alone.`}
        action={
          <a href="/admin/loans/export" className={buttonOutlineClass}>
            Export CSV
          </a>
        }
      />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.ok ? (
        <p className="rounded-none bg-accent-50 px-4 py-3 text-sm text-ink">
          Decision recorded ({params.ok}{params.votes ? `, ${params.votes} approvals` : ""}).
        </p>
      ) : null}

      <Card title="Applications">
        <Table head={["Member", "Book", "Amount", "Status", "Votes", "Decision"]}>
          {rows.map(({ loan, memberName, memberPhone }) => {
            const v = counts.get(loan.id) ?? { approve: 0, reject: 0 };
            return (
              <tr key={loan.id}>
                <td className="py-2 pr-4">
                  <p className="font-medium text-ink">{memberName ?? "—"}</p>
                  <p className="text-xs text-muted">{memberPhone}</p>
                </td>
                <td className="py-2 pr-4 capitalize text-body">{loan.type.replace("_", " ")}</td>
                <td className="py-2 pr-4">{formatKes(loan.amount)}</td>
                <td className="py-2 pr-4"><Status value={loan.status} /></td>
                <td className="py-2 pr-4 text-xs text-body">
                  {v.approve}✓ / {v.reject}✕
                </td>
                <td className="py-2">
                  <div className="flex flex-wrap justify-end gap-2">
                    {loan.status === "pending" ? (
                      <>
                        <form action={decide}>
                          <input type="hidden" name="loanId" value={loan.id} />
                          <input type="hidden" name="action" value="approve" />
                          <button className={buttonClass + " !px-3 !py-1 !text-xs"}>Approve</button>
                        </form>
                        <form action={decide}>
                          <input type="hidden" name="loanId" value={loan.id} />
                          <input type="hidden" name="action" value="reject" />
                          <button className="border border-accent-200 bg-surface px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-accent-600 transition hover:bg-accent-50">
                            Reject
                          </button>
                        </form>
                      </>
                    ) : null}
                    {loan.status === "approved" ? (
                      <form action={decide}>
                        <input type="hidden" name="loanId" value={loan.id} />
                        <input type="hidden" name="action" value="disburse" />
                        <button className={buttonClass + " !px-3 !py-1 !text-xs"}>Disburse</button>
                      </form>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </div>
  );
}
