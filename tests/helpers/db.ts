import { eq } from "drizzle-orm";
import { db, sql } from "@/db";
import {
  communityCustomers,
  communityLoanRepayments,
  communityLoans,
  communityProducts,
  loans,
  members,
} from "@/db/schema";

/** TRUNCATE ... CASCADE reaches every table that references members. */
export async function resetDb(): Promise<void> {
  await sql.unsafe("truncate table members cascade");
}

let seq = 0;

export async function makeMember(overrides: Partial<typeof members.$inferInsert> = {}) {
  seq += 1;
  const [row] = await db
    .insert(members)
    .values({
      name: `Test Member ${seq}`,
      nationalId: String(100000000 + seq),
      phone: `2547${String(seq).padStart(8, "0")}`,
      passwordHash: "not-a-real-hash",
      role: "Member",
      isAdmin: false,
      isNative: true,
      paid: true,
      status: "active",
      ...overrides,
    })
    .returning();
  return row;
}

export async function makeLoan(memberId: number, amount = 1000) {
  const [row] = await db
    .insert(loans)
    .values({
      memberId,
      type: "normal",
      amount: amount.toFixed(2),
      balance: amount.toFixed(2),
      amountRepaid: "0.00",
      status: "pending",
    })
    .returning();
  return row;
}

export async function loanStatus(id: number) {
  const [row] = await db.select({ status: loans.status }).from(loans).where(eq(loans.id, id)).limit(1);
  return row?.status;
}

// --- community book -------------------------------------------------------
// Community customers do not reference members, so resetDb's cascade leaves
// their rows behind; this truncates the three tables a community test creates.

export async function resetCommunityDb(): Promise<void> {
  await sql.unsafe(
    "truncate table community_loans, community_customers, community_products restart identity cascade",
  );
}

export async function makeCommunityCustomer(overrides: Partial<typeof communityCustomers.$inferInsert> = {}) {
  seq += 1;
  const [row] = await db
    .insert(communityCustomers)
    .values({
      fullName: `Community Customer ${seq}`,
      phoneNumber: `2548${String(seq).padStart(8, "0")}`,
      nationalId: String(200000000 + seq),
      passwordHash: "not-a-real-hash",
      ...overrides,
    })
    .returning();
  return row;
}

export async function makeCommunityProduct(overrides: Partial<typeof communityProducts.$inferInsert> = {}) {
  seq += 1;
  const [row] = await db
    .insert(communityProducts)
    .values({
      productName: `Product ${seq}`,
      productType: "okoa_loan",
      minimumAmount: "100.00",
      maximumAmount: "5000.00",
      interestRate: "10.00",
      durationInMonths: 1,
      requiresApproval: false,
      isActive: true,
      ...overrides,
    })
    .returning();
  return row;
}

/** An approved loan of 1000 at 10% interest, so 1100 is repayable in total. */
export async function makeCommunityLoan(customerId: number, productId: number) {
  const [row] = await db
    .insert(communityLoans)
    .values({
      customerId,
      productId,
      amount: "1000.00",
      interestAmount: "100.00",
      totalRepayable: "1100.00",
      amountRepaid: "0.00",
      status: "approved",
    })
    .returning();
  return row;
}

export async function communityLoanRow(id: number) {
  const [row] = await db.select().from(communityLoans).where(eq(communityLoans.id, id)).limit(1);
  return row;
}

export async function communityRepaymentCount(loanId: number): Promise<number> {
  const rows = await db
    .select({ id: communityLoanRepayments.id })
    .from(communityLoanRepayments)
    .where(eq(communityLoanRepayments.loanId, loanId));
  return rows.length;
}
