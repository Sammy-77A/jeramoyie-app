import { redirect } from "next/navigation";
import { requireCustomer } from "@/lib/auth";
import {
  activeProducts,
  applyForCommunityLoan,
  customerBalance,
  customerLoanTotal,
  loansForCustomer,
  recentTransactions,
  repayLoan,
  requestWithdrawal,
} from "@/lib/services/community";
import { amountSchema, formToObject } from "@/lib/validation";
import { collectionsAvailable } from "@/lib/payments";
import { formatKes } from "@/lib/money";
import { Alert, buttonJadeClass, Card, Empty, inputClass, labelClass, Money, PageHeader, Stat, Status, Table } from "@/components/ui";
import { messageOf } from "@/lib/errors";

export const metadata = { title: "Community account" };

async function borrowAction(formData: FormData) {
  "use server";
  const customer = await requireCustomer();
  const data = formToObject(formData);
  let failure: string | null = null;

  try {
    const amount = amountSchema.parse(data.amount);
    await applyForCommunityLoan({
      customerId: customer.id,
      productId: Number(data.productId),
      amount,
    });
  } catch (error) {
    failure = messageOf(error, "Could not apply");
  }

  if (failure) redirect(`/community?error=${encodeURIComponent(failure)}`);
  redirect("/community?ok=applied");
}

async function repayAction(formData: FormData) {
  "use server";
  const customer = await requireCustomer();
  const data = formToObject(formData);
  let failure: string | null = null;

  try {
    const amount = amountSchema.parse(data.amount);
    await repayLoan({ loanId: Number(data.loanId), amount, method: "cash" });
  } catch (error) {
    failure = messageOf(error, "Could not repay");
  }

  if (failure) redirect(`/community?error=${encodeURIComponent(failure)}`);
  redirect("/community?ok=repaid");
}

async function withdrawAction(formData: FormData) {
  "use server";
  const customer = await requireCustomer();
  const data = formToObject(formData);
  let failure: string | null = null;

  try {
    const amount = amountSchema.parse(data.amount);
    await requestWithdrawal({ customerId: customer.id, amount });
  } catch (error) {
    failure = messageOf(error, "Could not request");
  }

  if (failure) redirect(`/community?error=${encodeURIComponent(failure)}`);
  redirect("/community?ok=withdrawal");
}

export default async function CommunityDashboard({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const customer = await requireCustomer();
  const params = await searchParams;

  const [balance, loansTotal, products, loans, transactions] = await Promise.all([
    customerBalance(customer.id),
    customerLoanTotal(customer.id),
    activeProducts(),
    loansForCustomer(customer.id),
    recentTransactions(customer.id),
  ]);

  const open = loans.filter((l) => ["approved", "completed"].includes(l.loan.status));

  return (
    <div className="space-y-6">
      <PageHeader title={`Karibu, ${customer.fullName.split(" ")[0]}`} subtitle="Your savings and community loans." />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.ok ? (
        <Alert tone="success">
          {params.ok === "applied"
            ? "Application submitted for review."
            : params.ok === "repaid"
              ? "Repayment recorded."
              : "Withdrawal requested — the office will process it."}
        </Alert>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <Stat label="Savings balance" value={formatKes(balance)} note="Held on your behalf" tone="jade" />
        <Stat
          label="Loans outstanding"
          value={formatKes(loansTotal)}
          note={loansTotal > 0 ? "Repayable to the community book" : "No loan balance"}
          tone={loansTotal > 0 ? "accent" : "default"}
        />
      </div>

      <Card title="Products" subtitle={collectionsAvailable() ? undefined : "Payments are recorded by the office for now."}>
        {products.length === 0 ? (
          <Empty>The office has not published products yet.</Empty>
        ) : (
          <div className="space-y-4">
            <Table head={["Product", "Type", "Range", "Interest", "Duration"]}>
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 pr-4 font-medium text-ink">{p.productName}</td>
                  <td className="py-2 pr-4 capitalize text-body">{p.productType.replace("_", " ")}</td>
                  <td className="py-2 pr-4 text-body">
                    {formatKes(p.minimumAmount)} – {formatKes(p.maximumAmount)}
                  </td>
                  <td className="py-2 pr-4 text-body">{Number(p.interestRate)}%</td>
                  <td className="py-2 text-body">{p.durationInMonths} mo</td>
                </tr>
              ))}
            </Table>

            <form action={borrowAction} className="grid gap-3 border-t border-line/70 pt-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
              <div>
                <label className={labelClass} htmlFor="productId">Apply for</label>
                <select id="productId" name="productId" className={inputClass}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.productName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="amount">Amount (KSh)</label>
                <input id="amount" name="amount" inputMode="decimal" required className={inputClass} />
              </div>
              <button type="submit" className={buttonJadeClass}>Apply</button>
            </form>
          </div>
        )}
      </Card>

      <Card title="Your loans">
        {loans.length === 0 ? (
          <Empty>No loans yet.</Empty>
        ) : (
          <Table head={["Applied", "Product", "Amount", "Owed", "Status"]}>
            {loans.map(({ loan, product }) => (
              <tr key={loan.id}>
                <td className="py-2 pr-4 text-body">{new Date(loan.createdAt).toLocaleDateString("en-KE")}</td>
                <td className="py-2 pr-4 text-body">{product?.productName ?? "—"}</td>
                <td className="py-2 pr-4"><Money value={loan.amount} /></td>
                <td className="py-2 pr-4 text-body">
                  {formatKes(Number(loan.totalRepayable) - Number(loan.amountRepaid))}
                </td>
                <td className="py-2"><Status value={loan.status} /></td>
              </tr>
            ))}
          </Table>
        )}

        {open.length > 0 ? (
          <form action={repayAction} className="mt-4 grid gap-3 border-t border-line/70 pt-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
            <div>
              <label className={labelClass} htmlFor="loanId">Repay</label>
              <select id="loanId" name="loanId" className={inputClass}>
                {open.map(({ loan, product }) => (
                  <option key={loan.id} value={loan.id}>
                    {product?.productName ?? `Loan #${loan.id}`} · {formatKes(Number(loan.totalRepayable) - Number(loan.amountRepaid))} left
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="repayAmount">Amount (KSh)</label>
              <input id="repayAmount" name="amount" inputMode="decimal" required className={inputClass} />
            </div>
            <button type="submit" className={buttonJadeClass}>Repay</button>
          </form>
        ) : null}
      </Card>

      <Card title="Savings activity">
        {transactions.length === 0 ? (
          <Empty>No savings activity yet.</Empty>
        ) : (
          <Table head={["Date", "Type", "Amount", "Reference"]}>
            {transactions.map((t) => (
              <tr key={t.id}>
                <td className="py-2 pr-4 text-body">{new Date(t.createdAt).toLocaleDateString("en-KE")}</td>
                <td className="py-2 pr-4 capitalize text-body">{t.transactionType}</td>
                <td className="py-2 pr-4">
                  <Money value={t.amount} tone={t.transactionType === "deposit" ? "pos" : "neg"} />
                </td>
                <td className="py-2 text-muted">{t.referenceCode ?? "—"}</td>
              </tr>
            ))}
          </Table>
        )}

        <form
          action={withdrawAction}
          className="mt-4 grid gap-3 border-t border-line/70 pt-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end"
        >
          <div className="hidden sm:block" />
          <div>
            <label className={labelClass} htmlFor="withdrawAmount">Amount (KSh)</label>
            <input id="withdrawAmount" name="amount" inputMode="decimal" required className={inputClass} />
          </div>
          <button type="submit" className={buttonJadeClass}>Request withdrawal</button>
        </form>
      </Card>
    </div>
  );
}
