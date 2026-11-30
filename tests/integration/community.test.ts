import { beforeEach, describe, expect, it } from "vitest";
import { repayLoan } from "@/lib/services/community";
import {
  communityLoanRow,
  communityRepaymentCount,
  makeCommunityCustomer,
  makeCommunityLoan,
  makeCommunityProduct,
  resetCommunityDb,
} from "../helpers/db";

beforeEach(resetCommunityDb);

async function scenario() {
  const customer = await makeCommunityCustomer();
  const product = await makeCommunityProduct();
  const loan = await makeCommunityLoan(customer.id, product.id);
  return { customer, product, loan };
}

describe("community repayment ownership", () => {
  it("refuses a repayment against another customer's loan", async () => {
    const a = await scenario();
    const b = await makeCommunityCustomer();

    await expect(
      repayLoan({ loanId: a.loan.id, customerId: b.id, amount: 100, method: "cash" }),
    ).rejects.toThrow("Loan not found");

    const after = await communityLoanRow(a.loan.id);
    expect(Number(after.amountRepaid)).toBe(0);
    expect(after.status).toBe("approved");
    expect(await communityRepaymentCount(a.loan.id)).toBe(0);
  });

  it("lets a customer repay their own loan", async () => {
    const { customer, loan } = await scenario();

    const result = await repayLoan({ loanId: loan.id, customerId: customer.id, amount: 300 });

    expect(result.outstanding).toBe(800);
    const after = await communityLoanRow(loan.id);
    expect(Number(after.amountRepaid)).toBe(300);
    expect(after.status).toBe("approved");
  });

  it("reflects a customer's own foreign-loan attempt as a missing loan", async () => {
    const a = await scenario();
    const b = await makeCommunityCustomer();

    await expect(
      repayLoan({ loanId: 999999, customerId: b.id, amount: 10 }),
    ).rejects.toThrow("Loan not found");
    expect(await communityRepaymentCount(a.loan.id)).toBe(0);
  });
});

describe("office-recorded community repayments", () => {
  it("records a witnessed repayment and closes the loan at the total", async () => {
    const { loan } = await scenario();

    const result = await repayLoan({
      loanId: loan.id,
      amount: 1100,
      method: "cash",
      reference: "RCPT-1",
      recordedByAdminId: 1,
    });

    expect(result.settled).toBe(true);
    expect(result.outstanding).toBe(0);
    const after = await communityLoanRow(loan.id);
    expect(Number(after.amountRepaid)).toBe(1100);
    expect(after.status).toBe("completed");
    expect(await communityRepaymentCount(loan.id)).toBe(1);
  });

  it("refuses a repayment that is neither bound to a customer nor recorded by the office", async () => {
    const { loan } = await scenario();

    await expect(repayLoan({ loanId: loan.id, amount: 50, method: "cash" })).rejects.toThrow(
      "bound to a customer or recorded by the office",
    );

    const after = await communityLoanRow(loan.id);
    expect(Number(after.amountRepaid)).toBe(0);
    expect(await communityRepaymentCount(loan.id)).toBe(0);
  });
});
