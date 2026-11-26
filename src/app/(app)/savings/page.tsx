import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePaidMember } from "@/lib/auth";
import { initiateCollection, type PaymentPurpose } from "@/lib/services/payments";
import { collectionsAvailable } from "@/lib/payments";
import { amountSchema, formToObject } from "@/lib/validation";
import {
  memberWeekly,
  recentSavings,
  recentShares,
  savingsBalanceFor,
  sharesBalanceFor,
} from "@/lib/services/ledger";
import { welfareBalance } from "@/lib/services/welfare";
import {
  Card,
  Empty,
  Money,
  PageHeader,
  Status,
  Table,
  buttonClass,
  inputClass,
  labelClass,
} from "@/components/ui";
import { formatKes } from "@/lib/money";

export const metadata = { title: "Savings" };

const PURPOSES: Array<{ value: PaymentPurpose; label: string }> = [
  { value: "normal_savings", label: "Savings deposit" },
  { value: "table_banking", label: "Table banking shares" },
  { value: "welfare", label: "Welfare contribution" },
  { value: "weekly", label: "This week's contribution" },
];

async function depositAction(formData: FormData) {
  "use server";
  const member = await requirePaidMember();
  const data = formToObject(formData);

  try {
    const amount = amountSchema.parse(data.amount);
    const purpose = (data.purpose as PaymentPurpose) ?? "normal_savings";
    await initiateCollection({ memberId: member.id, phone: member.phone, amount, purpose });
    revalidatePath("/savings");
    redirect(`/savings?sent=${encodeURIComponent(amount.toFixed(2))}`);
  } catch (error) {
    redirect(`/savings?error=${encodeURIComponent(error instanceof Error ? error.message : "Payment failed")}`);
  }
}

export default async function SavingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string }>;
}) {
  const member = await requirePaidMember();
  const params = await searchParams;

  const savings = await savingsBalanceFor(member.id);
  const shares = await sharesBalanceFor(member.id);
  const welfare = await welfareBalance(member.id);
  const weekly = await memberWeekly(member.id);
  const txns = await recentSavings(member.id);
  const shareTxns = await recentShares(member.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Savings"
        subtitle="Your two books, welfare and weekly contributions in one place."
      />

      {params.error ? (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{params.error}</p>
      ) : null}
      {params.sent ? (
        <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">
          Payment request sent. Approve the M-Pesa prompt on your phone to complete it.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card title="Normal savings">
          <p className="text-2xl font-bold text-gray-900">
            {formatKes(savings)}
          </p>
          <p className="mt-1 text-xs text-gray-500">Withdrawable at the meeting, with notice.</p>
        </Card>
        <Card title="Table banking">
          <p className="text-2xl font-bold text-gray-900">
            {formatKes(shares)}
          </p>
          <p className="mt-1 text-xs text-gray-500">Share capital — earns dividends.</p>
        </Card>
        <Card title="Welfare">
          <p className="text-2xl font-bold text-gray-900">{formatKes(welfare)}</p>
          <p className="mt-1 text-xs text-gray-500">Covers bereavement and emergencies.</p>
        </Card>
      </div>

      <Card
        title="Make a payment"
        subtitle={collectionsAvailable() ? "You will get an M-Pesa prompt on your phone." : undefined}
      >
        {collectionsAvailable() ? (
          <form action={depositAction} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label className={labelClass} htmlFor="purpose">
                Paying into
              </label>
              <select id="purpose" name="purpose" className={inputClass} defaultValue="normal_savings">
                {PURPOSES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="amount">
                Amount (KSh)
              </label>
              <input id="amount" name="amount" inputMode="decimal" required className={inputClass} placeholder="1000" />
            </div>
            <button type="submit" className={buttonClass}>
              Pay with M-Pesa
            </button>
          </form>
        ) : (
          <p className="text-sm text-gray-600">
            M-Pesa is not connected yet, so payments are recorded by the treasurer at the meeting. Tell
            them which book you are paying into.
          </p>
        )}
      </Card>

      <Card title="Normal savings history">
        {txns.length === 0 ? (
          <Empty>No savings transactions yet.</Empty>
        ) : (
          <Table head={["Date", "Type", "Amount", "Balance", "Note"]}>
            {txns.map((t) => (
              <tr key={t.id}>
                <td className="py-2 pr-4 text-gray-600">{t.transactionDate}</td>
                <td className="py-2 pr-4 capitalize text-gray-700">{t.transactionType}</td>
                <td className="py-2 pr-4">
                  <Money value={t.amount} tone={t.transactionType === "deposit" ? "pos" : "neg"} />
                </td>
                <td className="py-2 pr-4 text-gray-600">{t.balanceAfter ? formatKes(t.balanceAfter) : "—"}</td>
                <td className="py-2 text-gray-500">{t.description ?? "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Table banking history">
        {shareTxns.length === 0 ? (
          <Empty>No share transactions yet.</Empty>
        ) : (
          <Table head={["Date", "Type", "Amount", "Balance"]}>
            {shareTxns.map((t) => (
              <tr key={t.id}>
                <td className="py-2 pr-4 text-gray-600">{t.transactionDate}</td>
                <td className="py-2 pr-4 capitalize text-gray-700">{t.transactionType}</td>
                <td className="py-2 pr-4">
                  <Money value={t.amount} tone={t.transactionType === "share" ? "pos" : "neg"} />
                </td>
                <td className="py-2 text-gray-600">{t.balanceAfter ? formatKes(t.balanceAfter) : "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Weekly contributions" subtitle="One payment per week; paying twice does not double count.">
        {weekly.length === 0 ? (
          <Empty>Nothing recorded for this year yet.</Empty>
        ) : (
          <Table head={["Week", "Amount", "Status", "Paid on"]}>
            {weekly.map((w) => (
              <tr key={w.id}>
                <td className="py-2 pr-4 text-gray-700">Week {w.weekNumber}</td>
                <td className="py-2 pr-4">
                  <Money value={w.amount} />
                </td>
                <td className="py-2 pr-4">
                  <Status value={w.status} />
                </td>
                <td className="py-2 text-gray-600">{w.paidDate ? new Date(w.paidDate).toLocaleDateString("en-KE") : "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
