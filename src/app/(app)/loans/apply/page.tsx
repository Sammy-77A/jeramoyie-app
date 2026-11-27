import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePaidMember } from "@/lib/auth";
import { getMemberSummary, normalLoanLimit, UWEZO_TIERS } from "@/lib/finance-summary";
import { applyForLoan, approvalThreshold, type LoanType } from "@/lib/services/loans";
import { amountSchema, formToObject } from "@/lib/validation";
import { formatKes } from "@/lib/money";
import { Alert, buttonClass, buttonOutlineClass, Card, inputClass, labelClass, PageHeader } from "@/components/ui";
import { messageOf } from "@/lib/errors";

export const metadata = { title: "Apply for a loan" };

async function applyAction(formData: FormData) {
  "use server";
  const member = await requirePaidMember();
  const data = formToObject(formData);

  let applied: number | null = null;
  let failure: string | null = null;

  try {
    const type = (data.type as LoanType) ?? "normal";
    const amount = amountSchema.parse(data.amount);
    await applyForLoan({ memberId: member.id, type, amount, purpose: data.purpose });
    applied = await approvalThreshold();
  } catch (error) {
    failure = messageOf(error, "Could not submit");
  }

  if (failure) redirect(`/loans/apply?error=${encodeURIComponent(failure)}`);
  redirect(`/loans?applied=${applied ?? ""}`);
}

export default async function ApplyLoanPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const member = await requirePaidMember();
  const params = await searchParams;
  const summary = await getMemberSummary(member.id);
  const limit = normalLoanLimit(summary);
  const threshold = await approvalThreshold();

  return (
    <div className="space-y-6">
      <PageHeader title="Apply for a loan" subtitle="Applications are reviewed by the committee." />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}

      <Card title="Available books">
        <ul className="space-y-2 text-sm text-body">
          <li>
            <strong>Normal loan</strong> — up to {formatKes(limit)} (2× savings, max {formatKes(500_000)}), due in 12 months.
          </li>
          <li>
            <strong>Table banking loan</strong> — against your share capital, due in 3 months.
          </li>
          <li>
            <strong>Uwezo loan</strong> — fixed at{" "}
            {UWEZO_TIERS.map((t) => `${formatKes(t.amount)} (requires ${formatKes(t.welfareRequired)} welfare)`).join(" or ")}, due in 3 months.
          </li>
        </ul>
        <p className="mt-3 text-xs text-muted">
          Approval needs {threshold} committee votes, or the Loan Chairperson's approval.
        </p>
      </Card>

      <Card title="New application">
        <form action={applyAction} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="type">Loan book</label>
              <select id="type" name="type" className={inputClass} defaultValue="normal">
                <option value="normal">Normal</option>
                <option value="table_banking">Table banking</option>
                <option value="uwezo">Uwezo (5,000 / 10,000)</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="amount">Amount (KSh)</label>
              <input id="amount" name="amount" inputMode="decimal" required className={inputClass} placeholder="20000" />
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="purpose">What is it for?</label>
            <textarea id="purpose" name="purpose" rows={3} className={inputClass} placeholder="Stock for my shop" />
          </div>
          <div className="flex gap-3">
            <button type="submit" className={buttonClass}>Submit application</button>
            <Link href="/loans" className={buttonOutlineClass}>Cancel</Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
