import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { loans, members, pendingPayments } from "@/db/schema";
import { decimal } from "@/lib/money";
import { env } from "@/lib/env";
import { collectionsAvailable, getPaymentProvider, getProviderById, type PaymentEvent } from "@/lib/payments";
import {
  applyRepayment,
  applyRepaymentTx,
  creditSavings,
  creditSavingsTx,
  creditShares,
  creditSharesTx,
  creditWelfare,
  creditWelfareTx,
  payWeekly,
  payWeeklyTx,
  type Tx,
} from "@/lib/services/ledger";
import { notify } from "@/lib/notify";

export type PaymentPurpose =
  | "normal_savings"
  | "welfare"
  | "table_banking"
  | "weekly"
  | "loan_repayment"
  | "registration";

/**
 * Ask the active provider to collect money. The provider is chosen by config,
 * never imported directly, so the same call works for any gateway.
 */
export async function initiateCollection(input: {
  memberId: number;
  phone: string;
  amount: number;
  purpose: PaymentPurpose;
  loanId?: number;
}): Promise<{ reference: string; message: string }> {
  if (!collectionsAvailable()) {
    throw new Error("Online payments are not connected yet. Pay at the meeting and the treasurer will record it.");
  }
  if (input.amount <= 0) throw new Error("Enter an amount greater than zero");

  const provider = getPaymentProvider();
  const result = await provider.initiateCollection({
    phone: input.phone,
    amount: input.amount,
    reference: `JM${input.memberId}`,
    description: input.purpose.replace(/_/g, " "),
  });

  await db.insert(pendingPayments).values({
    memberId: input.memberId,
    amount: decimal(input.amount),
    paymentType: input.purpose,
    provider: provider.id,
    checkoutRequestId: result.providerReference,
    phoneNumber: input.phone,
    loanId: input.loanId ?? null,
    status: "pending",
  });

  return { reference: result.providerReference, message: result.message };
}

/**
 * Registration fee. Unlike the other purposes this posts nothing to a ledger:
 * paying it flips the member's `paid` flag, which unlocks savings and loans.
 */
export async function initiateRegistrationFee(member: { id: number; phone: string; paid: boolean }) {
  if (member.paid) throw new Error("Your registration fee is already recorded");
  if (!collectionsAvailable()) {
    throw new Error("Online collection is not switched on. Ask an office bearer to record your fee.");
  }

  // Reuse a prompt that is still waiting instead of sending a second one.
  const existing = await db
    .select()
    .from(pendingPayments)
    .where(
      and(
        eq(pendingPayments.memberId, member.id),
        eq(pendingPayments.paymentType, "registration"),
        eq(pendingPayments.status, "pending"),
      ),
    )
    .limit(1);
  if (existing[0]) {
    return {
      reference: existing[0].checkoutRequestId,
      message: "A fee request is already waiting — check your phone and approve it.",
    };
  }

  return initiateCollection({
    memberId: member.id,
    phone: member.phone,
    amount: env.MPESA_REG_FEE,
    purpose: "registration",
  });
}

/**
 * Provider-agnostic webhook handling. The adapter normalises the payload; this
 * function owns the financial consequences and is idempotent.
 */
export async function handlePaymentWebhook(
  providerId: string,
  payload: unknown,
): Promise<{ handled: boolean; reason?: string }> {
  const provider = getProviderById(providerId);
  if (!provider) return { handled: false, reason: `unknown provider ${providerId}` };

  const event = provider.parseWebhook(payload);
  if (!event) return { handled: false, reason: "unrecognised payload" };

  const rows = await db
    .select()
    .from(pendingPayments)
    .where(eq(pendingPayments.checkoutRequestId, event.providerReference))
    .limit(1);
  const payment = rows[0];
  if (!payment) return { handled: false, reason: "unknown reference" };
  if (payment.status !== "pending") return { handled: false, reason: `already ${payment.status}` };

  if (event.status === "failed") {
    await db
      .update(pendingPayments)
      .set({ status: "failed", resultDesc: event.message ?? "Payment failed" })
      .where(sql`${pendingPayments.id} = ${payment.id} and ${pendingPayments.status} = 'pending'`);
    return { handled: true, reason: "payment failed" };
  }

  const memberId = payment.memberId;
  const amount = event.amount ?? Number(payment.amount);

  type Outcome =
    | { handled: boolean; reason?: string; registration?: number; credited?: { memberId: number; amount: number; purpose: string } };

  let outcome: Outcome;
  try {
    // One transaction: claim the row, unlock the member or post the money, and
    // only then commit. If the ledger write fails the claim rolls back too, so
    // the payment is still pending and the provider's retry can credit it.
    // Claiming first (the old behaviour) left money marked received but never
    // credited whenever the second step failed.
    outcome = await db.transaction(async (tx) => {
      const claimed = await tx
        .update(pendingPayments)
        .set({
          status: "completed",
          completedAt: new Date(),
          mpesaReceipt: event.receipt ?? null,
          resultDesc: event.message ?? null,
        })
        .where(sql`${pendingPayments.id} = ${payment.id} and ${pendingPayments.status} = 'pending'`)
        .returning({ id: pendingPayments.id });

      if (claimed.length === 0) return { handled: false, reason: "claimed by another worker" };
      if (!memberId) return { handled: true, reason: "no member on payment" };

      // The fee unlocks the account instead of moving money into a book.
      if (payment.paymentType === "registration") {
        await tx.update(members).set({ paid: true, updatedAt: new Date() }).where(eq(members.id, memberId));
        return { handled: true, reason: "registration fee paid", registration: memberId };
      }

      await applyPaymentToLedger(
        tx,
        payment.paymentType as PaymentPurpose,
        memberId,
        amount,
        event,
        payment.loanId,
      );
      return { handled: true, credited: { memberId, amount, purpose: payment.paymentType } };
    });
  } catch (error) {
    // The claim rolled back, so the row is retryable. Leave a note for the
    // office in case the provider gives up; never swallow the error.
    await db
      .update(pendingPayments)
      .set({ resultDesc: `Credited failed: ${error instanceof Error ? error.message : "unknown"}` })
      .where(sql`${pendingPayments.id} = ${payment.id} and ${pendingPayments.status} = 'pending'`)
      .catch(() => undefined);
    throw error;
  }

  // Notifications after the money is committed: a failed email must never undo it.
  if (outcome.registration) {
    const [payer] = await db.select().from(members).where(eq(members.id, outcome.registration)).limit(1);
    if (payer) {
      await notify(
        { userType: "member", userId: payer.id, name: payer.name, email: payer.email },
        "Registration complete",
        `We received your registration fee${event.receipt ? ` (${event.receipt})` : ""}. Savings, loans and welfare are now open to you.`,
        "approval",
      ).catch((error) => console.error("registration notification failed", payer.id, error));
    }
  }

  if (outcome.credited) {
    const { memberId: creditedId, amount: creditedAmount, purpose } = outcome.credited;
    const [member] = await db.select().from(members).where(eq(members.id, creditedId)).limit(1);
    if (member) {
      await notify(
        { userType: "member", userId: member.id, name: member.name, email: member.email },
        "Payment received",
        `We received KSh ${creditedAmount.toLocaleString("en-KE")}${
          event.receipt ? ` (${event.receipt})` : ""
        } for ${purpose.replace(/_/g, " ")}.`,
        "payment",
      ).catch((error) => console.error("payment notification failed", member.id, error));
    }
  }

  return outcome;
}

/**
 * Payments the provider says it collected, but which never reached a ledger:
 * the claim and the ledger write share a transaction now, so these can only be
 * rows left behind before that fix (or a hard database failure). They need an
 * office bearer to record the money by hand.
 */
export async function stuckPayments(limit = 10) {
  return db
    .select({
      id: pendingPayments.id,
      memberId: pendingPayments.memberId,
      memberName: members.name,
      amount: pendingPayments.amount,
      paymentType: pendingPayments.paymentType,
      mpesaReceipt: pendingPayments.mpesaReceipt,
      resultDesc: pendingPayments.resultDesc,
      completedAt: pendingPayments.completedAt,
    })
    .from(pendingPayments)
    .leftJoin(members, eq(members.id, pendingPayments.memberId))
    .where(and(eq(pendingPayments.status, "completed"), sql`${pendingPayments.resultDesc} like 'Credited failed:%'`))
    .orderBy(desc(pendingPayments.completedAt))
    .limit(limit);
}

async function applyPaymentToLedger(
  tx: Tx,
  purpose: PaymentPurpose,
  memberId: number,
  amount: number,
  event: PaymentEvent,
  loanId: number | null,
): Promise<void> {
  const receipt = event.receipt ?? undefined;

  switch (purpose) {
    case "normal_savings":
      await creditSavingsTx(tx, { memberId, amount, description: "Mobile money deposit", reference: receipt });
      break;
    case "table_banking":
      await creditSharesTx(tx, { memberId, amount, description: "Mobile money share purchase", reference: receipt });
      break;
    case "welfare":
      await creditWelfareTx(tx, { memberId, amount, description: "Mobile money welfare contribution" });
      break;
    case "weekly":
      await payWeeklyTx(tx, { memberId, amount, reference: receipt });
      break;
    case "loan_repayment":
      if (!loanId) throw new Error("Repayment without a loan");
      await applyRepaymentTx(tx, { loanId, amount, method: "mobile", reference: receipt });
      break;
    default:
      throw new Error(`Payment type ${purpose} is not handled by the member ledger`);
  }
}

export async function paymentStatus(reference: string) {
  const rows = await db
    .select()
    .from(pendingPayments)
    .where(eq(pendingPayments.checkoutRequestId, reference))
    .limit(1);
  return rows[0] ?? null;
}

/** Office-bearer shortcut: record money received outside any gateway. */
export async function recordManualPayment(input: {
  memberId: number;
  amount: number;
  purpose: PaymentPurpose;
  reference?: string;
  loanId?: number;
}): Promise<void> {
  if (input.amount <= 0) throw new Error("Enter an amount greater than zero");
  const ref = input.reference?.trim() || "manual";

  if (input.purpose === "normal_savings") {
    await creditSavings({ memberId: input.memberId, amount: input.amount, description: "Cash deposit", reference: ref });
  } else if (input.purpose === "table_banking") {
    await creditShares({ memberId: input.memberId, amount: input.amount, description: "Cash share purchase", reference: ref });
  } else if (input.purpose === "welfare") {
    await creditWelfare({ memberId: input.memberId, amount: input.amount, description: "Welfare contribution" });
  } else if (input.purpose === "weekly") {
    await payWeekly({ memberId: input.memberId, amount: input.amount, reference: ref });
  } else if (input.purpose === "loan_repayment") {
    if (!input.loanId) throw new Error("Choose the loan being repaid");
    await applyRepayment({ loanId: input.loanId, amount: input.amount, method: "cash", reference: ref });
  }
}

export async function repayableLoans(memberId: number) {
  return db
    .select()
    .from(loans)
    .where(sql`${loans.memberId} = ${memberId} and ${loans.status} in ('approved','active')`)
    .orderBy(loans.requestedAt);
}
