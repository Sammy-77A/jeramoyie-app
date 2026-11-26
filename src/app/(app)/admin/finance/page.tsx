import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members, normalSavings } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { recordManualPayment, repayableLoans, type PaymentPurpose } from "@/lib/services/payments";
import { logAdminAction } from "@/lib/services/audit";
import { amountSchema, formToObject } from "@/lib/validation";
import { formatKes } from "@/lib/money";
import { Card, PageHeader, Table, buttonClass, inputClass, labelClass } from "@/components/ui";

export const metadata = { title: "Finance" };

const PURPOSES: Array<{ value: PaymentPurpose; label: string }> = [
  { value: "normal_savings", label: "Savings deposit" },
  { value: "table_banking", label: "Table banking shares" },
  { value: "welfare", label: "Welfare contribution" },
  { value: "weekly", label: "Weekly contribution" },
  { value: "loan_repayment", label: "Loan repayment" },
];

async function recordPayment(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const data = formToObject(formData);

  try {
    const memberId = Number(data.memberId);
    const amount = amountSchema.parse(data.amount);
    const purpose = data.purpose as PaymentPurpose;
    const loanId = data.loanId ? Number(data.loanId) : undefined;

    await recordManualPayment({ memberId, amount, purpose, reference: data.reference, loanId });
    await logAdminAction(admin.id, "Manual payment recorded", `member=${memberId} amount=${amount} purpose=${purpose}`);
    redirect(`/admin/finance?ok=${encodeURIComponent(`${formatKes(amount)} recorded`)}`);
  } catch (error) {
    redirect(`/admin/finance?error=${encodeURIComponent(error instanceof Error ? error.message : "Failed")}`);
  }
}

export default async function AdminFinancePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; memberId?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const [people, recent] = await Promise.all([
    db.select().from(members).orderBy(members.name),
    db.select().from(normalSavings).orderBy(desc(normalSavings.createdAt)).limit(15),
  ]);

  const selectedMemberId = Number(params.memberId ?? 0) || people[0]?.id;
  const openLoans = selectedMemberId ? await repayableLoans(selectedMemberId) : [];

  return (
    <div className="space-y-6">
      <PageHeader title="Finance" subtitle="Record money received at the meeting or by hand." />

      {params.error ? <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{params.error}</p> : null}
      {params.ok ? <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">{params.ok}</p> : null}

      <Card title="Record a payment">
        <form action={recordPayment} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="memberId">Member</label>
            <select id="memberId" name="memberId" className={inputClass} defaultValue={selectedMemberId}>
              {people.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.phone}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="purpose">Paying into</label>
            <select id="purpose" name="purpose" className={inputClass}>
              {PURPOSES.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="amount">Amount (KSh)</label>
            <input id="amount" name="amount" inputMode="decimal" required className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="reference">Reference</label>
            <input id="reference" name="reference" className={inputClass} placeholder="Receipt or meeting note" />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className={buttonClass}>Record payment</button>
          </div>
        </form>
      </Card>

      <Card title="Latest savings entries">
        <Table head={["Member", "Date", "Type", "Amount", "Balance"]}>
          {recent.map((r) => {
            const member = people.find((m) => m.id === r.memberId);
            return (
              <tr key={r.id}>
                <td className="py-2 pr-4 text-gray-700">{member?.name ?? `#${r.memberId}`}</td>
                <td className="py-2 pr-4 text-gray-600">{r.transactionDate}</td>
                <td className="py-2 pr-4 capitalize text-gray-700">{r.transactionType}</td>
                <td className="py-2 pr-4">{formatKes(r.amount)}</td>
                <td className="py-2 text-gray-600">{r.balanceAfter ? formatKes(r.balanceAfter) : "—"}</td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </div>
  );
}
