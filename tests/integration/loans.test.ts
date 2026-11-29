import { beforeEach, describe, expect, it } from "vitest";
import { castDecision } from "@/lib/services/loans";
import { loanStatus, makeLoan, makeMember, resetDb } from "../helpers/db";

beforeEach(resetDb);

describe("loan decisions", () => {
  it("does not let the Loan Chairperson approve their own application", async () => {
    const chair = await makeMember({ role: "Loan Chairperson", isAdmin: true });
    const loan = await makeLoan(chair.id);

    await expect(castDecision({ loanId: loan.id, admin: chair, vote: "approve" })).rejects.toThrow(
      "You cannot decide your own application",
    );
    expect(await loanStatus(loan.id)).toBe("pending");
  });

  it("lets the Loan Chairperson approve someone else instantly", async () => {
    const chair = await makeMember({ role: "Loan Chairperson", isAdmin: true });
    const applicant = await makeMember();
    const loan = await makeLoan(applicant.id);

    const result = await castDecision({ loanId: loan.id, admin: chair, vote: "approve" });
    expect(result.status).toBe("approved");
    expect(await loanStatus(loan.id)).toBe("approved");
  });

  it("needs two thirds of paid-up native members before approving by vote", async () => {
    const voterA = await makeMember();
    const voterB = await makeMember();
    const voterC = await makeMember();
    const applicant = await makeMember();
    const loan = await makeLoan(applicant.id);

    // Four paid native members: two thirds rounds up to three votes.
    const first = await castDecision({ loanId: loan.id, admin: voterA, vote: "approve" });
    expect(first.status).toBe("pending");
    const second = await castDecision({ loanId: loan.id, admin: voterB, vote: "approve" });
    expect(second.status).toBe("pending");
    const third = await castDecision({ loanId: loan.id, admin: voterC, vote: "approve" });

    expect(third.status).toBe("approved");
    expect(await loanStatus(loan.id)).toBe("approved");
  });

  it("refuses a second decision once the loan is closed", async () => {
    const chair = await makeMember({ role: "Loan Chairperson", isAdmin: true });
    const applicant = await makeMember();
    const loan = await makeLoan(applicant.id);

    await castDecision({ loanId: loan.id, admin: chair, vote: "approve" });
    await expect(castDecision({ loanId: loan.id, admin: chair, vote: "reject" })).rejects.toThrow(
      "already approved",
    );
  });
});
