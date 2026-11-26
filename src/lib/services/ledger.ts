import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  loanRepayments,
  loans,
  normalSavings,
  tableBankingShares,
  weeklyContributions,
  welfareContributions,
} from "@/db/schema";
import { decimal } from "@/lib/money";

/**
 * Every money movement goes through here so a balance can never be written
 * without a matching ledger row, and the ledger row always carries the balance
 * that resulted from it (the old app wrote `balance_after` only sometimes).
 */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function savingsBalance(tx: Tx, memberId: number): Promise<number> {
  const rows = await tx
    .select({
      balance: sql<string>`coalesce(sum(case when ${normalSavings.transactionType} = 'deposit' then ${normalSavings.amount} else -${normalSavings.amount} end), 0)`,
    })
    .from(normalSavings)
    .where(eq(normalSavings.memberId, memberId));
  return Number(rows[0]?.balance ?? 0);
}

export async function sharesBalance(tx: Tx, memberId: number): Promise<number> {
  const rows = await tx
    .select({
      balance: sql<string>`coalesce(sum(case when ${tableBankingShares.transactionType} = 'share' then ${tableBankingShares.amount} else -${tableBankingShares.amount} end), 0)`,
    })
    .from(tableBankingShares)
    .where(eq(tableBankingShares.memberId, memberId));
  return Number(rows[0]?.balance ?? 0);
}

/** Standalone (non-transactional) balance readers for pages. */
export async function savingsBalanceFor(memberId: number): Promise<number> {
  const rows = await db
    .select({
      balance: sql<string>`coalesce(sum(case when ${normalSavings.transactionType} = 'deposit' then ${normalSavings.amount} else -${normalSavings.amount} end), 0)`,
    })
    .from(normalSavings)
    .where(eq(normalSavings.memberId, memberId));
  return Number(rows[0]?.balance ?? 0);
}

export async function sharesBalanceFor(memberId: number): Promise<number> {
  const rows = await db
    .select({
      balance: sql<string>`coalesce(sum(case when ${tableBankingShares.transactionType} = 'share' then ${tableBankingShares.amount} else -${tableBankingShares.amount} end), 0)`,
    })
    .from(tableBankingShares)
    .where(eq(tableBankingShares.memberId, memberId));
  return Number(rows[0]?.balance ?? 0);
}

export type LedgerInput = {
  memberId: number;
  amount: number;
  description?: string;
  reference?: string;
  createdBy?: number | null;
  date?: string;
};

export async function creditSavings(input: LedgerInput): Promise<number> {
  if (input.amount <= 0) throw new Error("Amount must be greater than zero");
  return db.transaction(async (tx) => {
    const before = await savingsBalance(tx, input.memberId);
    const after = before + input.amount;
    await tx.insert(normalSavings).values({
      memberId: input.memberId,
      amount: decimal(input.amount),
      transactionType: "deposit",
      description: input.description ?? "Savings deposit",
      transactionDate: input.date ?? new Date().toISOString().slice(0, 10),
      balanceAfter: decimal(after),
    });
    return after;
  });
}

export async function debitSavings(input: LedgerInput): Promise<number> {
  if (input.amount <= 0) throw new Error("Amount must be greater than zero");
  return db.transaction(async (tx) => {
    const before = await savingsBalance(tx, input.memberId);
    if (input.amount > before) throw new Error("Insufficient savings balance");
    const after = before - input.amount;
    await tx.insert(normalSavings).values({
      memberId: input.memberId,
      amount: decimal(input.amount),
      transactionType: "withdrawal",
      description: input.description ?? "Savings withdrawal",
      transactionDate: input.date ?? new Date().toISOString().slice(0, 10),
      balanceAfter: decimal(after),
    });
    return after;
  });
}

export async function creditShares(input: LedgerInput): Promise<number> {
  if (input.amount <= 0) throw new Error("Amount must be greater than zero");
  return db.transaction(async (tx) => {
    const before = await sharesBalance(tx, input.memberId);
    const after = before + input.amount;
    await tx.insert(tableBankingShares).values({
      memberId: input.memberId,
      amount: decimal(input.amount),
      transactionType: "share",
      description: input.description ?? "Share purchase",
      transactionDate: input.date ?? new Date().toISOString().slice(0, 10),
      balanceAfter: decimal(after),
    });
    return after;
  });
}

export async function debitShares(input: LedgerInput): Promise<number> {
  if (input.amount <= 0) throw new Error("Amount must be greater than zero");
  return db.transaction(async (tx) => {
    const before = await sharesBalance(tx, input.memberId);
    if (input.amount > before) throw new Error("Insufficient share balance");
    const after = before - input.amount;
    await tx.insert(tableBankingShares).values({
      memberId: input.memberId,
      amount: decimal(input.amount),
      transactionType: "withdrawal",
      description: input.description ?? "Share withdrawal",
      transactionDate: input.date ?? new Date().toISOString().slice(0, 10),
      balanceAfter: decimal(after),
    });
    return after;
  });
}

export async function creditWelfare(input: LedgerInput & { type?: "normal" | "friendly" }): Promise<void> {
  if (input.amount <= 0) throw new Error("Amount must be greater than zero");
  await db.insert(welfareContributions).values({
    memberId: input.memberId,
    amount: decimal(input.amount),
    contributionType: input.type ?? "normal",
    description: input.description ?? "Welfare contribution",
    contributionDate: input.date ?? new Date().toISOString().slice(0, 10),
  });
}

export function isoWeek(date = new Date()): { week: number; year: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { week, year: d.getUTCFullYear() };
}

/** Weekly contributions are one row per member per week; paying twice is a no-op. */
export async function payWeekly(input: { memberId: number; amount: number; reference?: string }): Promise<void> {
  const { week, year } = isoWeek();
  await db
    .insert(weeklyContributions)
    .values({
      memberId: input.memberId,
      amount: decimal(input.amount),
      weekNumber: week,
      year,
      contributionDate: new Date().toISOString().slice(0, 10),
      status: "paid",
      paidDate: new Date(),
    })
    .onConflictDoUpdate({
      target: [weeklyContributions.memberId, weeklyContributions.weekNumber, weeklyContributions.year],
      set: { status: "paid", paidDate: new Date(), amount: decimal(input.amount) },
    });
}

/**
 * Apply a repayment to a specific loan and keep the loan row in step.
 * Returns the remaining balance so callers can report it.
 */
export async function applyRepayment(input: {
  loanId: number;
  amount: number;
  method?: string;
  reference?: string;
  recordedBy?: number | null;
  notes?: string;
}): Promise<{ remaining: number; closed: boolean }> {
  if (input.amount <= 0) throw new Error("Amount must be greater than zero");

  return db.transaction(async (tx) => {
    const rows = await tx.select().from(loans).where(eq(loans.id, input.loanId)).limit(1);
    const loan = rows[0];
    if (!loan) throw new Error("Loan not found");
    if (!["approved", "active"].includes(loan.status)) {
      throw new Error(`This loan is ${loan.status} and cannot take repayments`);
    }

    await tx.insert(loanRepayments).values({
      loanId: loan.id,
      memberId: loan.memberId,
      amount: decimal(input.amount),
      repaymentDate: new Date().toISOString().slice(0, 10),
      paymentMethod: input.method ?? "mpesa",
      referenceNumber: input.reference ?? null,
      recordedBy: input.recordedBy ?? null,
      notes: input.notes ?? null,
    });

    const repaid = Number(loan.amountRepaid) + input.amount;
    const remaining = Math.max(Number(loan.balance) - input.amount, 0);
    const closed = remaining <= 0;

    await tx
      .update(loans)
      .set({
        amountRepaid: decimal(repaid),
        balance: decimal(remaining),
        status: closed ? "completed" : "active",
        updatedAt: new Date(),
      })
      .where(eq(loans.id, loan.id));

    return { remaining, closed };
  });
}

export async function recentSavings(memberId: number, limit = 20) {
  return db
    .select()
    .from(normalSavings)
    .where(eq(normalSavings.memberId, memberId))
    .orderBy(desc(normalSavings.transactionDate), desc(normalSavings.id))
    .limit(limit);
}

export async function recentShares(memberId: number, limit = 20) {
  return db
    .select()
    .from(tableBankingShares)
    .where(eq(tableBankingShares.memberId, memberId))
    .orderBy(desc(tableBankingShares.transactionDate), desc(tableBankingShares.id))
    .limit(limit);
}

export async function memberWeekly(memberId: number) {
  const { year } = isoWeek();
  return db
    .select()
    .from(weeklyContributions)
    .where(and(eq(weeklyContributions.memberId, memberId), eq(weeklyContributions.year, year)))
    .orderBy(desc(weeklyContributions.weekNumber));
}
