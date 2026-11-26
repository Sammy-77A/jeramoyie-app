import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { loans, members, pendingPayments } from "@/db/schema";
import { decimal } from "@/lib/money";
import { stkPush } from "@/lib/mpesa/daraja";
import { mpesaConfigured, env } from "@/lib/env";
import { applyRepayment, creditSavings, creditShares, creditWelfare, payWeekly } from "@/lib/services/ledger";
import { notify } from "@/lib/notify";

export type PaymentPurpose =
  | "normal_savings"
  | "welfare"
  | "table_banking"
  | "weekly"
  | "loan_repayment";

export async function initiateStk(input: {
  memberId: number;
  phone: string;
  amount: number;
  purpose: PaymentPurpose;
  loanId?: number;
}): Promise<{ checkoutRequestId: string; message: string }> {
  if (!mpesaConfigured) {
    throw new Error("M-Pesa is not configured yet. Pay at the meeting and the treasurer will record it.");
  }
  if (input.amount <= 0) throw new Error("Enter an amount greater than zero");

  const response = await stkPush({
    phone: input.phone,
    amount: input.amount,
    accountReference: `JM${input.memberId}`,
    description: input.purpose.replace(/_/g, " ").slice(0, 13),
  });

  await db.insert(pendingPayments).values({
    memberId: input.memberId,
    amount: decimal(input.amount),
    paymentType: input.purpose,
    checkoutRequestId: response.CheckoutRequestID,
    merchantRequestId: response.MerchantRequestID,
    phoneNumber: input.phone,
    loanId: input.loanId ?? null,
    status: "pending",
  });

  return { checkoutRequestId: response.CheckoutRequestID, message: response.CustomerMessage };
}

type CallbackItem = { Name: string; Value: string | number };

export type StkCallback = {
  Body?: {
    stkCallback?: {
      MerchantRequestID?: string;
      CheckoutRequestID?: string;
      ResultCode?: number;
      ResultDesc?: string;
      CallbackMetadata?: { Item?: CallbackItem[] };
    };
  };
};

/**
 * Idempotent callback: the same CheckoutRequestID delivered twice credits once.
 * The claim is an atomic UPDATE ... WHERE status = 'pending'.
 */
export async function handleStkCallback(payload: StkCallback): Promise<{ handled: boolean; reason?: string }> {
  const cb = payload.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) return { handled: false, reason: "malformed payload" };

  const rows = await db
    .select()
    .from(pendingPayments)
    .where(eq(pendingPayments.checkoutRequestId, cb.CheckoutRequestID))
    .limit(1);
  const payment = rows[0];
  if (!payment) return { handled: false, reason: "unknown checkout id" };
  if (payment.status !== "pending") return { handled: false, reason: `already ${payment.status}` };

  const items = new Map((cb.CallbackMetadata?.Item ?? []).map((i) => [i.Name, i.Value]));
  const receipt = String(items.get("MpesaReceiptNumber") ?? "");
  const amount = Number(items.get("Amount") ?? payment.amount);
  const success = cb.ResultCode === 0;

  if (!success) {
    await db
      .update(pendingPayments)
      .set({ status: "failed", resultDesc: cb.ResultDesc ?? "Payment failed" })
      .where(eq(pendingPayments.id, payment.id));
    return { handled: true, reason: "payment failed" };
  }

  const claimed = await db
    .update(pendingPayments)
    .set({ status: "completed", completedAt: new Date(), mpesaReceipt: receipt, resultDesc: cb.ResultDesc })
    .where(sql`${pendingPayments.id} = ${payment.id} and ${pendingPayments.status} = 'pending'`)
    .returning({ id: pendingPayments.id });

  if (claimed.length === 0) return { handled: false, reason: "claimed by another worker" };

  const memberId = payment.memberId;
  if (!memberId) return { handled: true, reason: "no member on payment" };

  try {
    if (payment.paymentType === "normal_savings") {
      await creditSavings({ memberId, amount, description: "M-PESA savings deposit", reference: receipt });
    } else if (payment.paymentType === "table_banking") {
      await creditShares({ memberId, amount, description: "M-PESA share purchase", reference: receipt });
    } else if (payment.paymentType === "welfare") {
      await creditWelfare({ memberId, amount, description: "M-PESA welfare contribution" });
    } else if (payment.paymentType === "weekly") {
      await payWeekly({ memberId, amount, reference: receipt });
    } else if (payment.paymentType === "loan_repayment") {
      if (!payment.loanId) throw new Error("repayment without a loan id");
      await applyRepayment({
        loanId: payment.loanId,
        amount,
        method: "mpesa",
        reference: receipt,
      });
    }

    const [member] = await db.select().from(members).where(eq(members.id, memberId)).limit(1);
    if (member) {
      await notify(
        { userType: "member", userId: member.id, name: member.name, email: member.email },
        "Payment received",
        `We received KSh ${amount.toLocaleString("en-KE")} (${receipt}) for ${payment.paymentType.replace(/_/g, " ")}.`,
        "payment",
      );
    }
  } catch (error) {
    // Money arrived but applying it failed: keep the row completed with a note
    // so an admin can reconcile, rather than losing the receipt.
    await db
      .update(pendingPayments)
      .set({ resultDesc: `Credited failed: ${error instanceof Error ? error.message : "unknown"}` })
      .where(eq(pendingPayments.id, payment.id));
    throw error;
  }

  return { handled: true };
}

export async function paymentStatus(checkoutRequestId: string) {
  const rows = await db
    .select()
    .from(pendingPayments)
    .where(eq(pendingPayments.checkoutRequestId, checkoutRequestId))
    .limit(1);
  return rows[0] ?? null;
}

/** Admin shortcut: record money received outside M-Pesa. */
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
    await applyRepayment({
      loanId: input.loanId,
      amount: input.amount,
      method: "cash",
      reference: ref,
    });
  }
}

/** Loans a member can repay right now. */
export async function repayableLoans(memberId: number) {
  return db
    .select()
    .from(loans)
    .where(sql`${loans.memberId} = ${memberId} and ${loans.status} in ('approved','active')`)
    .orderBy(loans.requestedAt);
}

export { env };
