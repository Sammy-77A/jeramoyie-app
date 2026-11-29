import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pendingPayments } from "@/db/schema";
import { handlePaymentWebhook } from "@/lib/services/payments";
import { savingsBalanceFor } from "@/lib/services/ledger";
import { makeMember, resetDb } from "../helpers/db";

beforeEach(resetDb);

async function pendingPayment(memberId: number, over: Partial<typeof pendingPayments.$inferInsert> = {}) {
  const [row] = await db
    .insert(pendingPayments)
    .values({
      memberId,
      amount: "500.00",
      paymentType: "normal_savings",
      provider: "payhero",
      checkoutRequestId: "ws_CO_TEST_1",
      phoneNumber: "254700000001",
      status: "pending",
      ...over,
    })
    .returning();
  return row;
}

function successPayload(reference = "ws_CO_TEST_1") {
  return {
    response: {
      CheckoutRequestID: reference,
      ResultCode: 0,
      Amount: 500,
      MpesaReceiptNumber: "QGR7TEST",
      ResultDesc: "Success",
    },
  };
}

describe("payment webhook", () => {
  it("credits the ledger and marks the payment completed", async () => {
    const member = await makeMember();
    const created = await pendingPayment(member.id);

    const result = await handlePaymentWebhook("payhero", successPayload());
    expect(result.handled).toBe(true);

    const [payment] = await db.select().from(pendingPayments).where(eq(pendingPayments.id, created.id));
    expect(payment.status).toBe("completed");
    expect(payment.mpesaReceipt).toBe("QGR7TEST");
    expect(await savingsBalanceFor(member.id)).toBe(500);
  });

  it("credits once when the provider delivers the same callback twice", async () => {
    const member = await makeMember();
    await pendingPayment(member.id);

    await handlePaymentWebhook("payhero", successPayload());
    const second = await handlePaymentWebhook("payhero", successPayload());

    expect(second.handled).toBe(false);
    expect(second.reason).toContain("already completed");
    expect(await savingsBalanceFor(member.id)).toBe(500);
  });

  it("leaves the payment pending when the ledger write fails, so a retry can credit it", async () => {
    const member = await makeMember();
    // A purpose the member ledger does not know how to post.
    const created = await pendingPayment(member.id, { paymentType: "community_deposit" });

    await expect(handlePaymentWebhook("payhero", successPayload())).rejects.toThrow(
      "not handled by the member ledger",
    );

    const [payment] = await db.select().from(pendingPayments).where(eq(pendingPayments.id, created.id));
    expect(payment.status).toBe("pending");
    expect(payment.completedAt).toBeNull();
    expect(payment.resultDesc).toContain("Credited failed");
    expect(await savingsBalanceFor(member.id)).toBe(0);
  });

  it("ignores references it does not know", async () => {
    const result = await handlePaymentWebhook("payhero", successPayload("ws_CO_UNKNOWN"));
    expect(result.handled).toBe(false);
    expect(result.reason).toBe("unknown reference");
  });

  it("unlocks the account when the registration fee lands", async () => {
    const member = await makeMember({ paid: false });
    await pendingPayment(member.id, { paymentType: "registration", amount: "200.00" });

    const result = await handlePaymentWebhook("payhero", successPayload());
    expect(result.handled).toBe(true);
    expect(await savingsBalanceFor(member.id)).toBe(0);
  });
});
