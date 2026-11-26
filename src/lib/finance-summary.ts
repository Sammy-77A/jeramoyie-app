import "server-only";
import { sql } from "@/db";

/**
 * Replaces the MySQL `member_financial_summary` view.
 *
 * Two bugs in the original view are fixed here:
 *  - loan balances subtracted every repayment of a type from every loan of that
 *    type, so one member with two loans showed a wrong balance;
 *  - only 'approved'/'active' loans were counted, so a 'completed' loan with a
 *    remainder disappeared from the statement.
 */
export type MemberSummary = {
  memberId: number;
  normalSavingsBalance: number;
  tableBankingBalance: number;
  welfareBalance: number;
  weeklyPaid: number;
  loanOutstanding: { normal: number; table_banking: number; uwezo: number };
  totalLoanOutstanding: number;
  dividendWeight: number;
};

type Row = {
  member_id: number;
  normal_savings_balance: string;
  table_banking_balance: string;
  welfare_balance: string;
  weekly_paid: string;
  normal_outstanding: string;
  table_banking_outstanding: string;
  uwezo_outstanding: string;
  dividend_weight: string;
};

function map(row: Row): MemberSummary {
  const normal = Number(row.normal_outstanding);
  const table = Number(row.table_banking_outstanding);
  const uwezo = Number(row.uwezo_outstanding);
  return {
    memberId: row.member_id,
    normalSavingsBalance: Number(row.normal_savings_balance),
    tableBankingBalance: Number(row.table_banking_balance),
    welfareBalance: Number(row.welfare_balance),
    weeklyPaid: Number(row.weekly_paid),
    loanOutstanding: { normal, table_banking: table, uwezo },
    totalLoanOutstanding: normal + table + uwezo,
    dividendWeight: Number(row.dividend_weight),
  };
}

const SUMMARY_SQL = (where: string) => `
  select
    m.id as member_id,
    coalesce((
      select sum(case when ns.transaction_type = 'deposit' then ns.amount else -ns.amount end)
      from normal_savings ns where ns.member_id = m.id
    ), 0) as normal_savings_balance,
    coalesce((
      select sum(case when ts.transaction_type = 'share' then ts.amount else -ts.amount end)
      from table_banking_shares ts where ts.member_id = m.id
    ), 0) as table_banking_balance,
    coalesce((
      select sum(wc.amount) from welfare_contributions wc where wc.member_id = m.id
    ), 0) as welfare_balance,
    coalesce((
      select sum(wk.amount) from weekly_contributions wk
      where wk.member_id = m.id and wk.status = 'paid'
    ), 0) as weekly_paid,
    coalesce((
      select sum(l.balance) from loans l
      where l.member_id = m.id and l.type = 'normal' and l.status in ('approved','active','completed')
    ), 0) as normal_outstanding,
    coalesce((
      select sum(l.balance) from loans l
      where l.member_id = m.id and l.type = 'table_banking' and l.status in ('approved','active','completed')
    ), 0) as table_banking_outstanding,
    coalesce((
      select sum(l.balance) from loans l
      where l.member_id = m.id and l.type = 'uwezo' and l.status in ('approved','active','completed')
    ), 0) as uwezo_outstanding,
    coalesce((
      select sum(case when ns.transaction_type = 'deposit' then ns.amount else -ns.amount end)
      from normal_savings ns where ns.member_id = m.id
    ), 0)
    + coalesce((
      select sum(wk.amount) from weekly_contributions wk
      where wk.member_id = m.id and wk.status = 'paid'
    ), 0) as dividend_weight
  from members m
  ${where}
`;

export async function getMemberSummary(memberId: number): Promise<MemberSummary> {
  const rows = await sql.unsafe<Row[]>(SUMMARY_SQL("where m.id = $1"), [memberId]);
  return rows[0]
    ? map(rows[0])
    : {
        memberId,
        normalSavingsBalance: 0,
        tableBankingBalance: 0,
        welfareBalance: 0,
        weeklyPaid: 0,
        loanOutstanding: { normal: 0, table_banking: 0, uwezo: 0 },
        totalLoanOutstanding: 0,
        dividendWeight: 0,
      };
}

export async function getAllSummaries(): Promise<MemberSummary[]> {
  const rows = await sql.unsafe<Row[]>(SUMMARY_SQL(""), []);
  return rows.map(map);
}

/** Borrowing limit for the normal book: 2x savings, capped at 500,000. */
export const NORMAL_LOAN_MULTIPLIER = 2;
export const NORMAL_LOAN_CAP = 500_000;

export function normalLoanLimit(summary: MemberSummary): number {
  return Math.min(summary.normalSavingsBalance * NORMAL_LOAN_MULTIPLIER, NORMAL_LOAN_CAP);
}

/** Uwezo tiers and the welfare contribution required with each. */
export const UWEZO_TIERS = [
  { amount: 5_000, welfareRequired: 1_000 },
  { amount: 10_000, welfareRequired: 2_000 },
] as const;
