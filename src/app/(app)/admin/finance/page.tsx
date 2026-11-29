import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members, normalSavings } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { recordManualPayment, repayableLoans, stuckPayments, type PaymentPurpose } from "@/lib/services/payments";
import { logAdminAction } from "@/lib/services/audit";
import { amountSchema, formToObject } from "@/lib/validation";
import { formatKes } from "@/lib/money";
import Link from "next/link";
import { Alert, buttonClass, buttonOutlineClass, Card, inputClass, labelClass, Stat, Table } from "@/components/ui";
import { getAllSummaries } from "@/lib/finance-summary";
import { messageOf } from "@/lib/errors";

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

  let ok: string | null = null;
  let failure: string | null = null;

  try {
    const memberId = Number(data.memberId);
    const amount = amountSchema.parse(data.amount);
    const purpose = data.purpose as PaymentPurpose;
    const loanId = data.loanId ? Number(data.loanId) : undefined;

    await recordManualPayment({ memberId, amount, purpose, reference: data.reference, loanId });
    await logAdminAction(admin.id, "Manual payment recorded", `member=${memberId} amount=${amount} purpose=${purpose}`);
    ok = `${formatKes(amount)} recorded`;
  } catch (error) {
    failure = messageOf(error, "Failed");
  }

  if (failure) redirect(`/admin/finance?error=${encodeURIComponent(failure)}`);
  redirect(`/admin/finance?ok=${encodeURIComponent(ok ?? "")}`);
}

export default async function AdminFinancePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; memberId?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const [people, recent, summaries, stuck] = await Promise.all([
    db.select().from(members).orderBy(members.name),
    db.select().from(normalSavings).orderBy(desc(normalSavings.createdAt)).limit(15),
    getAllSummaries(),
    stuckPayments(),
  ]);

  const savingsHeld = summaries.reduce((sum, s) => sum + s.normalSavingsBalance, 0);
  const sharesHeld = summaries.reduce((sum, s) => sum + s.tableBankingBalance, 0);
  const loansOut = summaries.reduce((sum, s) => sum + s.totalLoanOutstanding, 0);
  const balanceFor = (id: number) =>
    summaries.find((s) => s.memberId === id)?.normalSavingsBalance ?? 0;

  const selectedMemberId = Number(params.memberId ?? 0) || people[0]?.id;
  const openLoans = selectedMemberId ? await repayableLoans(selectedMemberId) : [];

  return (
    <div className="space-y-6">
      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.ok ? <Alert tone="success">{params.ok}</Alert> : null}

      {stuck.length > 0 ? (
        <Card
          title="Collected but not credited"
          subtitle="The provider took the money, the ledger write failed. Record these by hand with the receipt as the reference."
          tone="accent"
        >
          <Table head={["Member", "Received", { label: "Amount", align: "right" }, "Purpose", "Receipt", "Error"]}>
            {stuck.map((row) => (
              <tr key={row.id}>
                <td className="py-2 pr-4 text-body">{row.memberName ?? `#${row.memberId ?? "—"}`}</td>
                <td className="py-2 pr-4 text-body">{row.completedAt ? row.completedAt.toISOString().slice(0, 10) : "—"}</td>
                <td className="jm-numeric py-2 pr-4 text-right text-ink">{formatKes(row.amount)}</td>
                <td className="py-2 pr-4 capitalize text-body">{row.paymentType.replace(/_/g, " ")}</td>
                <td className="jm-numeric py-2 pr-4 text-body">{row.mpesaReceipt ?? "—"}</td>
                <td className="py-2 text-xs text-muted">{row.resultDesc}</td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-3">
        <Stat label="Savings held" value={formatKes(savingsHeld)} note="Across every member" />
        <Stat label="Share capital" value={formatKes(sharesHeld)} note="Table banking book" />
        <Stat
          label="Loans outstanding"
          value={formatKes(loansOut)}
          note="Active and approved loans"
          tone={loansOut > 0 ? "accent" : "default"}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-surface px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">Starting from zero?</p>
          <p className="mt-1 text-xs text-body">
            Load what each member already holds, once, from the opening-balances screen.
          </p>
        </div>
        <Link href="/admin/finance/opening" className={buttonOutlineClass}>
          Opening balances
        </Link>
      </div>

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
            <input
              id="reference"
              name="reference"
              className={inputClass}
              placeholder="Receipt or meeting note (optional)"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
            <button type="submit" className={buttonClass}>Record payment</button>
            <p className="text-xs text-muted">Every entry writes a ledger row the member can see immediately.</p>
          </div>
        </form>
      </Card>

      <Card
        title="Latest savings entries"
        subtitle="The whole money book, all four rows sets, exports as one sheet."
      >
        <p className="mb-4">
          <a href="/admin/finance/export" className={buttonOutlineClass}>
            Export money book (PDF)
          </a>
        </p>
        <Table
          head={[
            "Member",
            "Date",
            "Type",
            { label: "Amount", align: "right" },
            { label: "Current balance", align: "right" },
          ]}
        >
          {recent.map((r) => {
            const member = people.find((m) => m.id === r.memberId);
            return (
              <tr key={r.id}>
                <td className="py-3 pr-5 text-body">{member?.name ?? `#${r.memberId}`}</td>
                <td className="py-3 pr-5 text-body">{r.transactionDate}</td>
                <td className="py-3 pr-5 capitalize text-body">{r.transactionType}</td>
                <td className="jm-numeric py-3 pr-5 text-right text-ink">{formatKes(r.amount)}</td>
                <td className="jm-numeric py-3 text-right text-body">{formatKes(balanceFor(r.memberId))}</td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </div>
  );
}
