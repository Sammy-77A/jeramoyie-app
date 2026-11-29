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
  Alert,
  Card,
  Empty,
  Money,
  PageHeader,
  Stat,
  Status,
  Table,
  buttonClass,
  buttonOutlineClass,
  inputClass,
  labelClass,
} from "@/components/ui";
import { formatKes } from "@/lib/money";
import { messageOf } from "@/lib/errors";

export const metadata = { title: "Savings" };

/** Running balance when the ledger row has none (imported history). */
type Txn = {
  id: number;
  amount: string | number;
  transactionType: string;
  transactionDate: string;
  balanceAfter?: string | null;
  description?: string | null;
};

function withRunningBalance(rows: Txn[], positive: (type: string) => boolean) {
  const ascending = [...rows].reverse();
  let running = 0;
  const computed = ascending.map((row) => {
    const amount = Number(row.amount);
    running += positive(row.transactionType) ? amount : -amount;
    return { ...row, effectiveBalance: row.balanceAfter ? Number(row.balanceAfter) : running };
  });
  return computed.reverse();
}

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

  let sent: string | null = null;
  let failure: string | null = null;

  try {
    const amount = amountSchema.parse(data.amount);
    const purpose = (data.purpose as PaymentPurpose) ?? "normal_savings";
    await initiateCollection({ memberId: member.id, phone: member.phone, amount, purpose });
    sent = amount.toFixed(2);
  } catch (error) {
    // redirect() throws to navigate, so it must stay outside this try block.
    failure = messageOf(error, "Payment failed");
  }

  if (failure) redirect(`/savings?error=${encodeURIComponent(failure)}`);
  revalidatePath("/savings");
  redirect(`/savings?sent=${encodeURIComponent(sent ?? "")}`);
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
  const txns = withRunningBalance(await recentSavings(member.id), (type) => type === "deposit");
  const shareTxns = withRunningBalance(await recentShares(member.id), (type) => type === "share");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Savings"
        subtitle="Your two books, welfare and weekly contributions in one place."
        action={
          <a href="/savings/export" className={buttonOutlineClass}>
            Export PDF
          </a>
        }
      />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.sent ? (
        <Alert tone="success">Payment request sent. Approve the M-Pesa prompt on your phone.</Alert>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-3">
        <Stat label="Normal savings" value={formatKes(savings)} note="Withdrawable at the meeting, with notice." />
        <Stat label="Table banking" value={formatKes(shares)} note="Share capital — earns dividends." />
        <Stat label="Welfare" value={formatKes(welfare)} note="Covers bereavement and emergencies." />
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
          <div>
            <p className="text-sm text-body">
              Online collection is not switched on, so money reaches your books through the treasurer.
            </p>
            <ol className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                ["Tell the treasurer", "Which book you are paying into: savings, shares, welfare or this week's contribution."],
                ["They record it", "The amount is entered against your name at the meeting or on M-Pesa."],
                ["It shows here", "A ledger row appears below with the balance that followed it."],
              ].map(([title, body], i) => (
                <li key={title} className="border-t border-line pt-3">
                  <span className="jm-numeric text-[0.7rem] font-semibold text-accent-600">0{i + 1}</span>
                  <p className="mt-1 text-sm font-semibold text-ink">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-body">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        )}
      </Card>

      <Card title="Normal savings history">
        {txns.length === 0 ? (
          <Empty>No savings transactions yet.</Empty>
        ) : (
          <Table head={["Date", "Type", "Amount", "Balance", "Note"]}>
            {txns.map((t) => (
              <tr key={t.id}>
                <td className="py-2 pr-4 text-body">{t.transactionDate}</td>
                <td className="py-2 pr-4 capitalize text-body">{t.transactionType}</td>
                <td className="py-2 pr-4">
                  <Money value={t.amount} tone={t.transactionType === "deposit" ? "pos" : "neg"} />
                </td>
                <td className="py-2 pr-4 text-body">{formatKes(t.effectiveBalance)}</td>
                <td className="py-2 text-muted">{t.description ?? "—"}</td>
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
                <td className="py-2 pr-4 text-body">{t.transactionDate}</td>
                <td className="py-2 pr-4 capitalize text-body">{t.transactionType}</td>
                <td className="py-2 pr-4">
                  <Money value={t.amount} tone={t.transactionType === "share" ? "pos" : "neg"} />
                </td>
                <td className="py-2 text-body">{formatKes(t.effectiveBalance)}</td>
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
                <td className="py-2 pr-4 text-body">Week {w.weekNumber}</td>
                <td className="py-2 pr-4">
                  <Money value={w.amount} />
                </td>
                <td className="py-2 pr-4">
                  <Status value={w.status} />
                </td>
                <td className="py-2 text-body">{w.paidDate ? new Date(w.paidDate).toLocaleDateString("en-KE") : "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
