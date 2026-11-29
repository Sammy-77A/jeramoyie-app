import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { loans } from "@/db/schema";
import { applyRepayment, creditSavings, debitSavings, savingsBalanceFor, creditShares } from "@/lib/services/ledger";
import { makeLoan, makeMember, resetDb } from "../helpers/db";

beforeEach(resetDb);

describe("savings ledger", () => {
  it("records the balance that followed each movement", async () => {
    const member = await makeMember();

    expect(await creditSavings({ memberId: member.id, amount: 500 })).toBe(500);
    expect(await creditSavings({ memberId: member.id, amount: 250.5 })).toBe(750.5);
    expect(await debitSavings({ memberId: member.id, amount: 250.5 })).toBe(500);
    expect(await savingsBalanceFor(member.id)).toBe(500);
  });

  it("refuses to withdraw more than is held", async () => {
    const member = await makeMember();
    await creditSavings({ memberId: member.id, amount: 100 });

    await expect(debitSavings({ memberId: member.id, amount: 100.01 })).rejects.toThrow(
      "Insufficient savings balance",
    );
    expect(await savingsBalanceFor(member.id)).toBe(100);
  });

  it("refuses zero and negative amounts before writing anything", async () => {
    const member = await makeMember();
    await expect(creditSavings({ memberId: member.id, amount: 0 })).rejects.toThrow();
    await expect(creditSavings({ memberId: member.id, amount: -5 })).rejects.toThrow();
    expect(await savingsBalanceFor(member.id)).toBe(0);
  });

  it("keeps the two books apart", async () => {
    const member = await makeMember();
    await creditSavings({ memberId: member.id, amount: 300 });
    await creditShares({ memberId: member.id, amount: 900 });

    expect(await savingsBalanceFor(member.id)).toBe(300);
  });

  it("closes a loan when the last repayment lands, and refuses later ones", async () => {
    const member = await makeMember();
    const loan = await makeLoan(member.id, 1000);

    // A repayment only applies to money that was actually approved.
    await expect(applyRepayment({ loanId: loan.id, amount: 100 })).rejects.toThrow("cannot take repayments");

    await db.update(loans).set({ status: "approved" }).where(eq(loans.id, loan.id));

    const first = await applyRepayment({ loanId: loan.id, amount: 400 });
    expect(first).toEqual({ remaining: 600, closed: false });

    const last = await applyRepayment({ loanId: loan.id, amount: 600 });
    expect(last).toEqual({ remaining: 0, closed: true });

    await expect(applyRepayment({ loanId: loan.id, amount: 10 })).rejects.toThrow("cannot take repayments");
  });
});
