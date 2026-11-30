import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { communityCustomers, communityLoans, communityProducts } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  communityTotals,
  decideLoan,
  decideWithdrawal,
  pendingWithdrawals,
  allProducts,
  repayLoan,
} from "@/lib/services/community";
import { logAdminAction } from "@/lib/services/audit";
import { amountSchema, formToObject } from "@/lib/validation";
import { formatKes } from "@/lib/money";
import { Alert, buttonClass, Card, Empty, inputClass, labelClass, PageHeader, Status, Table } from "@/components/ui";

export const metadata = { title: "Community book" };

async function createProduct(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const data = formToObject(formData);
  try {
    const min = amountSchema.parse(data.minimumAmount);
    const max = amountSchema.parse(data.maximumAmount);
    if (!data.productName?.trim()) throw new Error("Give the product a name");

    await db.insert(communityProducts).values({
      productName: data.productName.trim(),
      productType: (["saving_scheme", "okoa_loan", "custom"].includes(data.productType)
        ? data.productType
        : "custom") as "saving_scheme" | "okoa_loan" | "custom",
      description: data.description?.trim() || null,
      minimumAmount: min.toFixed(2),
      maximumAmount: max.toFixed(2),
      interestRate: (Number(data.interestRate) || 0).toFixed(2),
      penaltyRate: (Number(data.penaltyRate) || 0).toFixed(2),
      durationInMonths: Number(data.durationInMonths) || 1,
      requiresApproval: data.requiresApproval === "on",
      isActive: true,
    });
    await logAdminAction(admin.id, "Community product created", data.productName);
    redirect("/admin/community?ok=product");
  } catch (error) {
    redirect(`/admin/community?error=${encodeURIComponent(error instanceof Error ? error.message : "Failed")}`);
  }
}

async function decideLoanAction(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const data = formToObject(formData);
  await decideLoan({
    loanId: Number(data.loanId),
    approve: data.action === "approve",
    comment: data.comment,
  });
  await logAdminAction(admin.id, `Community loan ${data.action}`, `loan=${data.loanId}`);
  redirect("/admin/community?ok=loan");
}

async function decideWithdrawalAction(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const data = formToObject(formData);
  await decideWithdrawal({
    id: Number(data.id),
    approve: data.action === "approve",
    comment: data.comment,
  });
  await logAdminAction(admin.id, `Community withdrawal ${data.action}`, `request=${data.id}`);
  redirect("/admin/community?ok=withdrawal");
}

async function recordRepaymentAction(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const data = formToObject(formData);
  try {
    const amount = amountSchema.parse(data.amount);
    await repayLoan({
      loanId: Number(data.loanId),
      amount,
      method: "cash",
      reference: data.reference?.trim() || undefined,
      recordedByAdminId: admin.id,
    });
    // The ledger row carries the customer and amount; the audit row names who
    // witnessed the cash, which is the control the customer portal must not own.
    await logAdminAction(
      admin.id,
      "Community repayment recorded",
      `loan=${data.loanId} amount=${amount.toFixed(2)} ref=${data.reference?.trim() || "none"}`,
    );
    redirect("/admin/community?ok=repayment");
  } catch (error) {
    redirect(`/admin/community?error=${encodeURIComponent(error instanceof Error ? error.message : "Failed")}`);
  }
}

export default async function AdminCommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const [totals, customers, products, loans, withdrawals] = await Promise.all([
    communityTotals(),
    db.select().from(communityCustomers).orderBy(desc(communityCustomers.createdAt)).limit(50),
    allProducts(),
    db
      .select({ loan: communityLoans, name: communityCustomers.fullName, product: communityProducts.productName })
      .from(communityLoans)
      .leftJoin(communityCustomers, eq(communityCustomers.id, communityLoans.customerId))
      .leftJoin(communityProducts, eq(communityProducts.id, communityLoans.productId))
      .orderBy(desc(communityLoans.createdAt))
      .limit(50),
    pendingWithdrawals(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader compact title="Community book" subtitle="Customers, products and approvals outside the SHG." />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.ok ? <Alert tone="success">Saved.</Alert> : null}

      <div className="grid gap-3 sm:grid-cols-4">
        <Card title="Customers"><p className="text-xl font-bold">{totals.customers}</p></Card>
        <Card title="Savings held"><p className="text-xl font-bold">{formatKes(totals.savings)}</p></Card>
        <Card title="Loans out"><p className="text-xl font-bold">{formatKes(totals.loansOutstanding)}</p></Card>
        <Card title="Awaiting approval"><p className="text-xl font-bold">{totals.pendingLoans}</p></Card>
      </div>

      <Card title="New product">
        <form action={createProduct} className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="productName">Name</label>
            <input id="productName" name="productName" required className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="productType">Type</label>
            <select id="productType" name="productType" className={inputClass}>
              <option value="okoa_loan">Okoa loan</option>
              <option value="saving_scheme">Saving scheme</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="minimumAmount">Minimum (KSh)</label>
            <input id="minimumAmount" name="minimumAmount" inputMode="decimal" required className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="maximumAmount">Maximum (KSh)</label>
            <input id="maximumAmount" name="maximumAmount" inputMode="decimal" required className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="interestRate">Interest %</label>
            <input id="interestRate" name="interestRate" inputMode="decimal" className={inputClass} defaultValue="10" />
          </div>
          <div>
            <label className={labelClass} htmlFor="durationInMonths">Months</label>
            <input id="durationInMonths" name="durationInMonths" inputMode="numeric" className={inputClass} defaultValue="3" />
          </div>
          <div className="flex items-center gap-2 sm:col-span-2">
            <input id="requiresApproval" name="requiresApproval" type="checkbox" defaultChecked />
            <label htmlFor="requiresApproval" className="text-sm text-body">Requires office approval</label>
          </div>
          <div className="sm:col-span-3">
            <button type="submit" className={buttonClass}>Create product</button>
          </div>
        </form>
      </Card>

      <Card title="Products">
        {products.length === 0 ? (
          <Empty>No products yet.</Empty>
        ) : (
          <Table head={["Product", "Type", "Range", "Interest", "Duration", "Active"]}>
            {products.map((p) => (
              <tr key={p.id}>
                <td className="py-2 pr-4 font-medium text-ink">{p.productName}</td>
                <td className="py-2 pr-4 capitalize text-body">{p.productType.replace("_", " ")}</td>
                <td className="py-2 pr-4 text-body">{formatKes(p.minimumAmount)} – {formatKes(p.maximumAmount)}</td>
                <td className="py-2 pr-4 text-body">{Number(p.interestRate)}%</td>
                <td className="py-2 pr-4 text-body">{p.durationInMonths} mo</td>
                <td className="py-2">{p.isActive ? "Yes" : "No"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Loan applications">
        {loans.length === 0 ? (
          <Empty>No community loans yet.</Empty>
        ) : (
          <Table head={["Customer", "Product", "Amount", "Repayable", "Status", "Action", "Record repayment"]}>
            {loans.map(({ loan, name, product }) => (
              <tr key={loan.id}>
                <td className="py-2 pr-4 text-body">{name ?? "—"}</td>
                <td className="py-2 pr-4 text-body">{product ?? "—"}</td>
                <td className="py-2 pr-4">{formatKes(loan.amount)}</td>
                <td className="py-2 pr-4 text-body">{formatKes(loan.totalRepayable)}</td>
                <td className="py-2 pr-4"><Status value={loan.status} /></td>
                <td className="py-2">
                  {loan.status === "pending" ? (
                    <div className="flex justify-end gap-2">
                      <form action={decideLoanAction}>
                        <input type="hidden" name="loanId" value={loan.id} />
                        <input type="hidden" name="action" value="approve" />
                        <button className={buttonClass + " !px-3 !py-1 !text-xs"}>Approve</button>
                      </form>
                      <form action={decideLoanAction}>
                        <input type="hidden" name="loanId" value={loan.id} />
                        <input type="hidden" name="action" value="reject" />
                        <button className="border border-accent-200 bg-surface px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-accent-600 transition hover:bg-accent-50">
                          Reject
                        </button>
                      </form>
                    </div>
                  ) : null}
                </td>
                <td className="py-2">
                  {["approved", "completed"].includes(loan.status) ? (
                    <form action={recordRepaymentAction} className="flex justify-end gap-2">
                      <input type="hidden" name="loanId" value={loan.id} />
                      <input
                        name="reference"
                        placeholder="Receipt"
                        aria-label="Receipt or reference"
                        className={inputClass + " w-24 !px-2 !py-1 !text-xs"}
                      />
                      <input
                        name="amount"
                        inputMode="decimal"
                        placeholder="Amount"
                        required
                        aria-label="Repayment amount"
                        className={inputClass + " w-24 !px-2 !py-1 !text-xs"}
                      />
                      <button className={buttonClass + " !px-3 !py-1 !text-xs"}>Post</button>
                    </form>
                  ) : null}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Withdrawal requests">
        {withdrawals.length === 0 ? (
          <Empty>Nothing pending.</Empty>
        ) : (
          <Table head={["Customer", "Amount", "Requested", "Action"]}>
            {withdrawals.map((w) => (
              <tr key={w.request.id}>
                <td className="py-2 pr-4 text-body">{w.name ?? "—"}</td>
                <td className="py-2 pr-4">{formatKes(w.request.amount)}</td>
                <td className="py-2 pr-4 text-body">{new Date(w.request.createdAt).toLocaleDateString("en-KE")}</td>
                <td className="py-2">
                  <div className="flex justify-end gap-2">
                    <form action={decideWithdrawalAction}>
                      <input type="hidden" name="id" value={w.request.id} />
                      <input type="hidden" name="action" value="approve" />
                      <button className={buttonClass + " !px-3 !py-1 !text-xs"}>Approve</button>
                    </form>
                    <form action={decideWithdrawalAction}>
                      <input type="hidden" name="id" value={w.request.id} />
                      <input type="hidden" name="action" value="reject" />
                      <button className="border border-accent-200 bg-surface px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-accent-600 transition hover:bg-accent-50">
                        Reject
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Customers">
        <Table head={["Name", "Phone", "National ID", "Joined", "Status"]}>
          {customers.map((c) => (
            <tr key={c.id}>
              <td className="py-2 pr-4 font-medium text-ink">{c.fullName}</td>
              <td className="py-2 pr-4 text-body">{c.phoneNumber}</td>
              <td className="py-2 pr-4 text-body">{c.nationalId}</td>
              <td className="py-2 pr-4 text-body">{new Date(c.createdAt).toLocaleDateString("en-KE")}</td>
              <td className="py-2"><Status value={c.status} /></td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
