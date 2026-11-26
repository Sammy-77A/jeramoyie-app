import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { members, shareOutHistory, welfareRequests } from "@/db/schema";
import { getPaymentProvider, payoutsAvailable } from "@/lib/payments";
import { decimal } from "@/lib/money";

/**
 * Outbound money (dividends, welfare). Uses whatever payout method the active
 * adapter exposes; when the adapter has none, the queue keeps the rows pending
 * so a treasurer can pay cash and mark them done.
 */
export async function sendDividendPayouts(input: { cycleYear: number }): Promise<{
  sent: number;
  failed: number;
  skipped: number;
}> {
  if (!payoutsAvailable()) {
    throw new Error("The active payment provider cannot send payouts yet. Record them as cash instead.");
  }

  const rows = await db
    .select({
      payout: shareOutHistory,
      phone: members.phone,
      name: members.name,
    })
    .from(shareOutHistory)
    .leftJoin(members, eq(members.id, shareOutHistory.memberId))
    .where(
      and(
        eq(shareOutHistory.cycleYear, input.cycleYear),
        eq(shareOutHistory.payoutStatus, "pending"),
        eq(shareOutHistory.payoutMethod, "mpesa"),
      ),
    );

  const provider = getPaymentProvider();
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const row of rows) {
    if (!row.phone || !provider.sendPayout) {
      skipped += 1;
      continue;
    }
    try {
      const result = await provider.sendPayout({
        phone: row.phone,
        amount: Number(row.payout.amountPaid),
        remarks: `Dividend ${input.cycleYear}`,
        reference: `DIV${input.cycleYear}-${row.payout.memberId}`,
      });
      await db
        .update(shareOutHistory)
        .set({
          payoutStatus: "completed",
          transactionReference: result.providerReference || row.payout.transactionReference,
        })
        .where(eq(shareOutHistory.id, row.payout.id));
      sent += 1;
    } catch (error) {
      console.error("dividend payout failed", row.payout.id, error);
      await db
        .update(shareOutHistory)
        .set({ payoutStatus: "failed" })
        .where(eq(shareOutHistory.id, row.payout.id));
      failed += 1;
    }
  }

  return { sent, failed, skipped };
}

/** Pay an approved welfare claim through the active provider. */
export async function sendWelfarePayout(input: {
  requestId: number;
  adminId: number;
}): Promise<{ reference: string | null }> {
  const rows = await db.select().from(welfareRequests).where(eq(welfareRequests.id, input.requestId)).limit(1);
  const request = rows[0];
  if (!request) throw new Error("Request not found");
  if (request.status !== "approved") throw new Error("Only approved requests can be paid");

  const memberRows = await db.select().from(members).where(eq(members.id, request.memberId)).limit(1);
  const member = memberRows[0];
  if (!member) throw new Error("Member not found");

  if (!payoutsAvailable()) {
    throw new Error("The active provider cannot send payouts yet — mark it as cash instead.");
  }

  const provider = getPaymentProvider();
  if (!provider.sendPayout) throw new Error("Provider has no payout support");

  const amount = Number(request.amountApproved ?? request.amountRequested);
  const result = await provider.sendPayout({
    phone: member.phone,
    amount,
    remarks: `Welfare ${request.requestType}`,
    reference: `WF${request.id}`,
  });

  await db
    .update(welfareRequests)
    .set({
      status: "paid",
      amountPaid: decimal(amount),
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMethod: provider.id,
      paymentReference: result.providerReference || null,
    })
    .where(eq(welfareRequests.id, request.id));

  return { reference: result.providerReference || null };
}

export async function markPayoutSettled(payoutId: number): Promise<void> {
  await db
    .update(shareOutHistory)
    .set({ payoutStatus: "completed" })
    .where(eq(shareOutHistory.id, payoutId));
}
