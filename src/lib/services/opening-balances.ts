import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { members, normalSavings, tableBankingShares, welfareContributions } from "@/db/schema";
import { creditSavings, creditShares, creditWelfare } from "@/lib/services/ledger";
import { getMemberSummary } from "@/lib/finance-summary";
import { logAdminAction } from "@/lib/services/audit";

/**
 * Opening balances: the one deliberate step that puts the group's real cash on
 * the books after the legacy history was left behind. Every row it writes is
 * tagged "Opening balance" so a second visit can never post it twice.
 */
export const OPENING_MARKER = "Opening balance";

export type OpeningEntry = { memberId: number; savings: number; shares: number; welfare: number };

export type OpeningRow = OpeningEntry & {
  name: string;
  phone: string;
  currentSavings: number;
  currentShares: number;
  currentWelfare: number;
  alreadyPosted: boolean;
};

export type OpeningIssue = { name: string; reason: string };

export async function openingOverview(): Promise<OpeningRow[]> {
  const people = await db
    .select({ id: members.id, name: members.name, phone: members.phone })
    .from(members)
    .where(and(eq(members.paid, true), eq(members.status, "active")))
    .orderBy(members.name);

  const ids = people.map((p) => p.id);
  if (ids.length === 0) return [];

  const [posted] = await Promise.all([
    db
      .select({ memberId: normalSavings.memberId })
      .from(normalSavings)
      .where(and(inArray(normalSavings.memberId, ids), eq(normalSavings.description, OPENING_MARKER)))
      .union(
        db
          .select({ memberId: tableBankingShares.memberId })
          .from(tableBankingShares)
          .where(and(inArray(tableBankingShares.memberId, ids), eq(tableBankingShares.description, OPENING_MARKER))),
      )
      .union(
        db
          .select({ memberId: welfareContributions.memberId })
          .from(welfareContributions)
          .where(
            and(inArray(welfareContributions.memberId, ids), eq(welfareContributions.description, OPENING_MARKER)),
          ),
      ),
  ]);

  const postedIds = new Set(posted.map((row) => row.memberId));
  const summaries = await Promise.all(people.map((p) => getMemberSummary(p.id)));

  return people.map((person, index) => {
    const summary = summaries[index];
    return {
      memberId: person.id,
      name: person.name,
      phone: person.phone,
      savings: 0,
      shares: 0,
      welfare: 0,
      currentSavings: summary.normalSavingsBalance,
      currentShares: summary.tableBankingBalance,
      currentWelfare: summary.welfareBalance,
      alreadyPosted: postedIds.has(person.id),
    };
  });
}

/** Drop rows that carry no money; keep the rest for preview or writing. */
export function meaningfulEntries(entries: OpeningEntry[]): OpeningEntry[] {
  return entries.filter((entry) => entry.savings > 0 || entry.shares > 0 || entry.welfare > 0);
}

export async function applyOpeningBalances(
  entries: OpeningEntry[],
  adminId: number,
): Promise<{ applied: number; skipped: OpeningIssue[] }> {
  const skipped: OpeningIssue[] = [];
  let applied = 0;

  const existing = await openingOverview();
  const byId = new Map(existing.map((row) => [row.memberId, row]));

  for (const entry of meaningfulEntries(entries)) {
    const row = byId.get(entry.memberId);
    if (!row) {
      skipped.push({ name: `#${entry.memberId}`, reason: "not an active paid-up member" });
      continue;
    }
    if (row.alreadyPosted) {
      skipped.push({ name: row.name, reason: "already has an opening balance" });
      continue;
    }

    // Each book is written separately so a later failure cannot leave a
    // half-priced member; totals are reported back for the receipt line.
    if (entry.savings > 0) {
      await creditSavings({ memberId: entry.memberId, amount: entry.savings, description: OPENING_MARKER });
    }
    if (entry.shares > 0) {
      await creditShares({ memberId: entry.memberId, amount: entry.shares, description: OPENING_MARKER });
    }
    if (entry.welfare > 0) {
      await creditWelfare({ memberId: entry.memberId, amount: entry.welfare, description: OPENING_MARKER });
    }
    applied += 1;
  }

  if (applied > 0) {
    const totals = meaningfulEntries(entries).reduce(
      (sum, e) => ({
        savings: sum.savings + e.savings,
        shares: sum.shares + e.shares,
        welfare: sum.welfare + e.welfare,
      }),
      { savings: 0, shares: 0, welfare: 0 },
    );
    await logAdminAction(
      adminId,
      "Opening balances posted",
      `members=${applied} savings=${totals.savings.toFixed(2)} shares=${totals.shares.toFixed(2)} welfare=${totals.welfare.toFixed(2)}`,
    );
  }

  return { applied, skipped };
}

/** Total already on the books, for the review screen. */
export async function booksTotals() {
  const [row] = await db
    .select({
      savings: sql<string>`coalesce((select sum(case when transaction_type = 'deposit' then amount else -amount end) from normal_savings), 0)`,
      shares: sql<string>`coalesce((select sum(case when transaction_type = 'share' then amount else -amount end) from table_banking_shares), 0)`,
      welfare: sql<string>`coalesce((select sum(amount) from welfare_contributions), 0)`,
    })
    .from(sql`(select 1) as t`);

  return {
    savings: Number(row?.savings ?? 0),
    shares: Number(row?.shares ?? 0),
    welfare: Number(row?.welfare ?? 0),
  };
}
