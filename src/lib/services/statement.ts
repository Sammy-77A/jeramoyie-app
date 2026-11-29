import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { getMemberSummary, normalLoanLimit } from "@/lib/finance-summary";
import { listLoansForMember, LOAN_LABELS, type LoanType } from "@/lib/services/loans";
import { memberWeekly, recentSavings, recentShares } from "@/lib/services/ledger";
import { welfareBalance } from "@/lib/services/welfare";
import { attendanceTotals } from "@/lib/services/meetings";
import type { StatementData } from "@/lib/statement-pdf";

/** Everything a statement needs, gathered once for both the screen and the PDF. */
export async function statementDataFor(memberId: number): Promise<StatementData | null> {
  const [member] = await db.select().from(members).where(eq(members.id, memberId)).limit(1);
  if (!member) return null;

  const [summary, welfare, savings, shares, weekly, loans, meetings] = await Promise.all([
    getMemberSummary(member.id),
    welfareBalance(member.id),
    recentSavings(member.id, 40),
    recentShares(member.id, 25),
    memberWeekly(member.id),
    listLoansForMember(member.id),
    attendanceTotals(member.id),
  ]);

  return {
    member: {
      name: member.name,
      phone: member.phone,
      nationalId: member.nationalId,
      role: member.role,
      joinedDate: member.joinedDate,
    },
    held: {
      normalSavings: summary.normalSavingsBalance,
      tableBanking: summary.tableBankingBalance,
      welfare,
    },
    loansOutstanding: summary.totalLoanOutstanding,
    borrowingLimit: normalLoanLimit(summary),
    loans: loans.map((loan) => ({
      requestedAt: loan.requestedAt,
      book: LOAN_LABELS[loan.type as LoanType] ?? loan.type,
      amount: Number(loan.amount),
      repaid: Number(loan.amountRepaid),
      balance: Number(loan.balance),
      dueOn: loan.dueOn,
      status: loan.status,
    })),
    savings: savings.map((row) => ({
      date: row.transactionDate,
      type: row.transactionType,
      amount: Number(row.amount),
      balance: Number(row.balanceAfter ?? 0),
      description: row.description,
    })),
    shares: shares.map((row) => ({ date: row.transactionDate, amount: Number(row.amount) })),
    weekly: weekly.map((row) => ({
      week: row.weekNumber,
      year: row.year,
      amount: Number(row.amount),
      status: row.status,
    })),
    meetings: {
      present: meetings.present,
      late: meetings.late,
      absent: meetings.absent,
      excused: meetings.excused,
    },
    issued: new Date(),
  };
}

export function statementFilename(name: string, when = new Date()): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `jeramoyie-statement-${slug}-${when.toISOString().slice(0, 10)}.pdf`;
}
