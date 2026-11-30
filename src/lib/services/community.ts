import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  communityCustomers,
  communityLoanRepayments,
  communityLoans,
  communityProducts,
  communitySavings,
  communityWithdrawalRequests,
} from "@/db/schema";
import { decimal } from "@/lib/money";

export type CommunityProduct = typeof communityProducts.$inferSelect;

export async function activeProducts(): Promise<CommunityProduct[]> {
  return db
    .select()
    .from(communityProducts)
    .where(eq(communityProducts.isActive, true))
    .orderBy(communityProducts.productName);
}

export async function allProducts(): Promise<CommunityProduct[]> {
  return db.select().from(communityProducts).orderBy(communityProducts.productName);
}

export async function customerBalance(customerId: number): Promise<number> {
  const rows = await db
    .select({
      balance: sql<string>`coalesce(sum(case when ${communitySavings.transactionType} = 'deposit' then ${communitySavings.amount} else -${communitySavings.amount} end), 0)`,
    })
    .from(communitySavings)
    .where(eq(communitySavings.customerId, customerId));
  return Number(rows[0]?.balance ?? 0);
}

export async function customerLoanTotal(customerId: number): Promise<number> {
  const rows = await db
    .select({
      outstanding: sql<string>`coalesce(sum(${communityLoans.totalRepayable} - ${communityLoans.amountRepaid}), 0)`,
    })
    .from(communityLoans)
    .where(
      and(
        eq(communityLoans.customerId, customerId),
        sql`${communityLoans.status} in ('approved','completed')`,
      ),
    );
  return Number(rows[0]?.outstanding ?? 0);
}

export async function deposit(input: { customerId: number; amount: number; reference?: string }) {
  if (input.amount <= 0) throw new Error("Enter an amount greater than zero");
  await db.insert(communitySavings).values({
    customerId: input.customerId,
    amount: decimal(input.amount),
    transactionType: "deposit",
    referenceCode: input.reference ?? null,
  });
}

export async function recentTransactions(customerId: number, limit = 20) {
  return db
    .select()
    .from(communitySavings)
    .where(eq(communitySavings.customerId, customerId))
    .orderBy(desc(communitySavings.createdAt))
    .limit(limit);
}

/** Product rules: min/max, interest and duration come from the product row. */
export async function applyForCommunityLoan(input: {
  customerId: number;
  productId: number;
  amount: number;
}) {
  const rows = await db
    .select()
    .from(communityProducts)
    .where(eq(communityProducts.id, input.productId))
    .limit(1);
  const product = rows[0];
  if (!product || !product.isActive) throw new Error("That product is not available");

  if (input.amount < Number(product.minimumAmount)) {
    throw new Error(`Minimum for ${product.productName} is KSh ${Number(product.minimumAmount).toLocaleString("en-KE")}`);
  }
  if (Number(product.maximumAmount) > 0 && input.amount > Number(product.maximumAmount)) {
    throw new Error(`Maximum for ${product.productName} is KSh ${Number(product.maximumAmount).toLocaleString("en-KE")}`);
  }

  const interest = input.amount * (Number(product.interestRate) / 100);
  const total = input.amount + interest;
  const due = new Date();
  due.setMonth(due.getMonth() + product.durationInMonths);

  const [row] = await db
    .insert(communityLoans)
    .values({
      customerId: input.customerId,
      productId: product.id,
      amount: decimal(input.amount),
      interestAmount: decimal(interest),
      totalRepayable: decimal(total),
      amountRepaid: "0",
      status: product.requiresApproval ? "pending" : "approved",
      dueDate: due.toISOString().slice(0, 10),
    })
    .returning({ id: communityLoans.id, status: communityLoans.status });

  return row;
}

export async function decideLoan(input: { loanId: number; approve: boolean; comment?: string }) {
  const rows = await db.select().from(communityLoans).where(eq(communityLoans.id, input.loanId)).limit(1);
  const loan = rows[0];
  if (!loan) throw new Error("Loan not found");
  if (loan.status !== "pending") throw new Error(`This loan is already ${loan.status}`);

  await db
    .update(communityLoans)
    .set({ status: input.approve ? "approved" : "rejected", updatedAt: new Date() })
    .where(eq(communityLoans.id, loan.id));
}

export async function repayLoan(input: {
  loanId: number;
  amount: number;
  method?: string;
  reference?: string;
  /**
   * Set when the customer is recording against their own loan. The loan lookup
   * then carries the customer id, so a loan belonging to somebody else reads as
   * missing. This is the only way money enters the book from a customer session.
   */
  customerId?: number;
  /** Set when an office bearer records a repayment they witnessed. */
  recordedByAdminId?: number;
}) {
  if (input.amount <= 0) throw new Error("Enter an amount greater than zero");
  if (!input.customerId && !input.recordedByAdminId) {
    throw new Error("A repayment must be bound to a customer or recorded by the office");
  }

  return db.transaction(async (tx) => {
    const ownedBy = input.customerId
      ? and(eq(communityLoans.id, input.loanId), eq(communityLoans.customerId, input.customerId))
      : eq(communityLoans.id, input.loanId);
    const rows = await tx.select().from(communityLoans).where(ownedBy).limit(1).for("update");
    const loan = rows[0];
    if (!loan) throw new Error("Loan not found");
    if (!["approved", "completed"].includes(loan.status)) throw new Error(`This loan is ${loan.status}`);

    await tx.insert(communityLoanRepayments).values({
      loanId: loan.id,
      amount: decimal(input.amount),
      paymentMethod: input.method ?? "cash",
      referenceCode: input.reference ?? null,
    });

    const repaid = Number(loan.amountRepaid) + input.amount;
    const settled = repaid >= Number(loan.totalRepayable);

    await tx
      .update(communityLoans)
      .set({
        amountRepaid: decimal(Math.min(repaid, Number(loan.totalRepayable))),
        status: settled ? "completed" : "approved",
        updatedAt: new Date(),
      })
      .where(eq(communityLoans.id, loan.id));

    return { settled, outstanding: Math.max(Number(loan.totalRepayable) - repaid, 0) };
  });
}

export async function loansForCustomer(customerId: number) {
  return db
    .select({ loan: communityLoans, product: communityProducts })
    .from(communityLoans)
    .leftJoin(communityProducts, eq(communityProducts.id, communityLoans.productId))
    .where(eq(communityLoans.customerId, customerId))
    .orderBy(desc(communityLoans.createdAt));
}

export async function requestWithdrawal(input: { customerId: number; amount: number }) {
  const balance = await customerBalance(input.customerId);
  if (input.amount <= 0) throw new Error("Enter an amount greater than zero");
  if (input.amount > balance) throw new Error("That is more than your savings balance");
  await db.insert(communityWithdrawalRequests).values({
    customerId: input.customerId,
    amount: decimal(input.amount),
    status: "pending",
  });
}

export async function decideWithdrawal(input: {
  id: number;
  approve: boolean;
  comment?: string;
}) {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(communityWithdrawalRequests)
      .where(eq(communityWithdrawalRequests.id, input.id))
      .limit(1);
    const request = rows[0];
    if (!request) throw new Error("Request not found");
    if (request.status !== "pending") throw new Error("Already decided");

    await tx
      .update(communityWithdrawalRequests)
      .set({
        status: input.approve ? "approved" : "rejected",
        adminComment: input.comment ?? null,
        updatedAt: new Date(),
      })
      .where(eq(communityWithdrawalRequests.id, request.id));

    if (input.approve) {
      await tx.insert(communitySavings).values({
        customerId: request.customerId,
        amount: request.amount,
        transactionType: "withdrawal",
        referenceCode: `WD${request.id}`,
      });
    }
  });
}

export async function pendingWithdrawals() {
  return db
    .select({ request: communityWithdrawalRequests, name: communityCustomers.fullName })
    .from(communityWithdrawalRequests)
    .leftJoin(communityCustomers, eq(communityCustomers.id, communityWithdrawalRequests.customerId))
    .where(eq(communityWithdrawalRequests.status, "pending"))
    .orderBy(communityWithdrawalRequests.createdAt);
}

export async function communityTotals() {
  const [customers, savings, loans] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(communityCustomers),
    db
      .select({
        total: sql<string>`coalesce(sum(case when ${communitySavings.transactionType} = 'deposit' then ${communitySavings.amount} else -${communitySavings.amount} end), 0)`,
      })
      .from(communitySavings),
    db
      .select({
        outstanding: sql<string>`coalesce(sum(${communityLoans.totalRepayable} - ${communityLoans.amountRepaid}), 0)`,
        pending: sql<number>`sum(case when ${communityLoans.status} = 'pending' then 1 else 0 end)::int`,
      })
      .from(communityLoans),
  ]);

  return {
    customers: customers[0]?.count ?? 0,
    savings: Number(savings[0]?.total ?? 0),
    loansOutstanding: Number(loans[0]?.outstanding ?? 0),
    pendingLoans: loans[0]?.pending ?? 0,
  };
}
