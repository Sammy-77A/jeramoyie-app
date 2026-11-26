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
import { Card, Empty, Money, PageHeader, Status, Table, buttonClass, buttonOutlineClass, inputClass, labelClass } from "@/components/ui";

export const metadata = { title: "Community account" };

async function borrowAction(formData: FormData) {
  "use server";
  const customer = await requireCustomer();
  const data = formToObject(formData);
  try {
    const amount = amountSchema.parse(data.amount);
    await applyForCommunityLoan({
      customerId: customer.id,
      productId: Number(data.productId),
      amount,
    });
    redirect("/community?ok=applied");
  } catch (error) {
    redirect(`/community?error=${encodeURIComponent(error instanceof Error ? error.message : "Could not apply")}`);
  }
}

async function repayAction(formData: FormData) {
  "use server";
  const customer = await requireCustomer();
  const data = formToObject(formData);
  try {
    const amount = amountSchema.parse(data.amount);
    await repayLoan({ loanId: Number(data.loanId), amount, method: "cash" });
    redirect("/community?ok=repaid");
  } catch (error) {
    redirect(`/community?error=${encodeURIComponent(error instanceof Error ? error.message : "Could not repay")}`);
  }
}

async function withdrawAction(formData: FormData) {
  "use server";
  const customer = await requireCustomer();
  const data = formToObject(formData);
  try {
    const amount = amountSchema.parse(data.amount);
    await requestWithdrawal({ customerId: customer.id, amount });
    redirect("/community?ok=withdrawal");
  } catch (error) {
    redirect(`/community?error=${encodeURIComponent(error instanceof Error ? error.message : "Could not request")}`);
  }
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

      {params.error ? <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{params.error}</p> : null}
      {params.ok ? (
        <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">
          {params.ok === "applied"
            ? "Application submitted for review."
            : params.ok === "repaid"
              ? "Repayment recorded."
              : "Withdrawal requested — the office will process it."}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Card title="Savings balance">
          <p className="text-2xl font-bold text-gray-900">{formatKes(balance)}</p>
        </Card>
        <Card title="Loans outstanding">
          <p className="text-2xl font-bold text-gray-900">{formatKes(loansTotal)}</p>
        </Card>
      </div>

      <Card title="Products" subtitle={collectionsAvailable() ? undefined : "Payments are recorded by the office for now."}>
        {products.length === 0 ? (
          <Empty>The office has not published products yet.</Empty>
        ) : (
          <div className="space-y-4">
            <Table head={["Product", "Type", "Range", "Interest", "Duration"]}>
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 pr-4 font-medium text-gray-900">{p.productName}</td>
                  <td className="py-2 pr-4 capitalize text-gray-700">{p.productType.replace("_", " ")}</td>
                  <td className="py-2 pr-4 text-gray-600">
                    {formatKes(p.minimumAmount)} – {formatKes(p.maximumAmount)}
                  </td>
                  <td className="py-2 pr-4 text-gray-600">{Number(p.interestRate)}%</td>
                  <td className="py-2 text-gray-600">{p.durationInMonths} mo</td>
                </tr>
              ))}
            </Table>

            <form action={borrowAction} className="grid gap-3 border-t border-gray-100 pt-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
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
              <button type="submit" className={buttonClass}>Apply</button>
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
                <td className="py-2 pr-4 text-gray-600">{new Date(loan.createdAt).toLocaleDateString("en-KE")}</td>
                <td className="py-2 pr-4 text-gray-700">{product?.productName ?? "—"}</td>
                <td className="py-2 pr-4"><Money value={loan.amount} /></td>
                <td className="py-2 pr-4 text-gray-600">
                  {formatKes(Number(loan.totalRepayable) - Number(loan.amountRepaid))}
                </td>
                <td className="py-2"><Status value={loan.status} /></td>
              </tr>
            ))}
          </Table>
        )}

        {open.length > 0 ? (
          <form action={repayAction} className="mt-4 grid gap-3 border-t border-gray-100 pt-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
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
            <button type="submit" className={buttonClass}>Repay</button>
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
                <td className="py-2 pr-4 text-gray-600">{new Date(t.createdAt).toLocaleDateString("en-KE")}</td>
                <td className="py-2 pr-4 capitalize text-gray-700">{t.transactionType}</td>
                <td className="py-2 pr-4">
                  <Money value={t.amount} tone={t.transactionType === "deposit" ? "pos" : "neg"} />
                </td>
                <td className="py-2 text-gray-500">{t.referenceCode ?? "—"}</td>
              </tr>
            ))}
          </Table>
        )}

        <form action={withdrawAction} className="mt-4 flex flex-wrap items-end gap-3 border-t border-gray-100 pt-4">
          <div>
            <label className={labelClass} htmlFor="withdrawAmount">Request a withdrawal (KSh)</label>
            <input id="withdrawAmount" name="amount" inputMode="decimal" required className={inputClass} />
          </div>
          <button type="submit" className={buttonOutlineClass}>Request</button>
        </form>
      </Card>
    </div>
  );
}
