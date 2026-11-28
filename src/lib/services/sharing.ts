import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { loans, members, shareOutHistory } from "@/db/schema";
import { decimal } from "@/lib/money";
import { creditSavings } from "@/lib/services/ledger";

/**
 * Yearly dividend run.
 *
 * Legacy formula kept: distributable profit is the penalties collected on
 * loans, shared in proportion to each member's (savings + paid weekly
 * contributions). Two changes: the weight now comes from the same query the
 * dashboards use, and a run is idempotent per member per cycle.
 */
export async function dividendPreview(cycleYear: number) {
  const penalties = await db
    .select({
      total: sql<string>`coalesce(sum(${loans.penaltyAccrued} + ${loans.penalty}), 0)`,
    })
    .from(loans);

  const profit = Number(penalties[0]?.total ?? 0);

  const rows = await db.execute(sql`
    with weights as (
      select m.id,
             m.name,
             m.payout_preference as payout,
             coalesce((select sum(case when ns.transaction_type = 'deposit' then ns.amount else -ns.amount end)
                       from normal_savings ns where ns.member_id = m.id), 0)
           + coalesce((select sum(wk.amount) from weekly_contributions wk
                       where wk.member_id = m.id and wk.status = 'paid'), 0) as weight
      from members m
      where m.status = 'active'
    ), total as (select sum(weight) as w from weights)
    select id, name, payout, weight,
           case when t.w > 0 then round(weight / t.w * ${profit}, 2) else 0 end as amount
    from weights, total t
    where weight > 0
    order by amount desc
  `);

  const list = (rows as unknown as Array<Record<string, unknown>>).map((r) => ({
    memberId: Number(r.id),
    name: String(r.name),
    payout: String(r.payout),
    weight: Number(r.weight),
    amount: Number(r.amount),
  }));

  const alreadyPaid = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(shareOutHistory)
    .where(and(eq(shareOutHistory.cycleType, "yearly"), eq(shareOutHistory.cycleYear, cycleYear)));

  return { profit, rows: list, alreadyRun: (alreadyPaid[0]?.count ?? 0) > 0 };
}

/** Records a dividend run. Reinvested amounts are credited to savings. */
export async function runDividends(input: {
  adminId: number;
  cycleYear: number;
  reinvestMembers?: number[];
}): Promise<{ paid: number; total: number }> {
  const { profit, rows, alreadyRun } = await dividendPreview(input.cycleYear);
  if (alreadyRun) throw new Error("A dividend run already exists for this year");
  if (profit <= 0) throw new Error("There are no penalty collections to distribute");
  if (rows.length === 0) throw new Error("No members have a dividend weight");

  const reinvest = new Set(input.reinvestMembers ?? []);
  let total = 0;

  for (const row of rows) {
    if (row.amount <= 0) continue;
    const method = reinvest.has(row.memberId) ? "savings" : row.payout;
    await db.insert(shareOutHistory).values({
      memberId: row.memberId,
      cycleType: "yearly",
      cycleYear: input.cycleYear,
      amountPaid: decimal(row.amount),
      payoutMethod: method === "mpesa" || method === "cash" || method === "savings" ? method : "mpesa",
      payoutStatus: method === "mpesa" ? "pending" : "completed",
      processedBy: input.adminId,
    });

    if (method === "savings") {
      await creditSavings({
        memberId: row.memberId,
        amount: row.amount,
        description: `Dividend reinvestment ${input.cycleYear}`,
      });
    }
    total += row.amount;
  }

  return { paid: rows.length, total };
}

export async function shareOutForYear(cycleYear: number) {
  return db.select().from(shareOutHistory).where(eq(shareOutHistory.cycleYear, cycleYear));
}

/** Members of the run who still need their money handed over. */
export async function pendingPayouts(cycleYear: number) {
  return db
    .select({
      payout: shareOutHistory,
      name: members.name,
      phone: members.phone,
    })
    .from(shareOutHistory)
    .leftJoin(members, eq(members.id, shareOutHistory.memberId))
    .where(and(eq(shareOutHistory.cycleYear, cycleYear), eq(shareOutHistory.payoutStatus, "pending")))
    .orderBy(shareOutHistory.memberId);
}

/**
 * Pays a dividend by hand: cash at the meeting or an M-Pesa transfer the
 * treasurer made from the phone. PayHero publishes no send-money API, so this
 * is the only payout path today; a future provider would replace the reference
 * capture, not the records.
 */
export async function settleDividendPayout(input: {
  payoutId: number;
  adminId: number;
  method: "cash" | "mpesa";
  reference: string;
}): Promise<{ memberId: number; amount: number }> {
  const rows = await db.select().from(shareOutHistory).where(eq(shareOutHistory.id, input.payoutId)).limit(1);
  const payout = rows[0];
  if (!payout) throw new Error("Payout not found");
  if (payout.payoutStatus === "completed") throw new Error("Already marked paid");

  await db
    .update(shareOutHistory)
    .set({
      payoutStatus: "completed",
      payoutMethod: input.method,
      transactionReference: input.reference.trim() || null,
      processedBy: input.adminId,
      shareOutDate: new Date(),
    })
    .where(eq(shareOutHistory.id, input.payoutId));

  return { memberId: payout.memberId, amount: Number(payout.amountPaid) };
}

export async function activeMemberCount(): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(members)
    .where(eq(members.status, "active"));
  return rows[0]?.count ?? 0;
}
