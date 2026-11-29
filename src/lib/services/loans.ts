import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { loanVotes, loans, members, tableBankingShares } from "@/db/schema";
import { decimal } from "@/lib/money";
import { getMemberSummary, normalLoanLimit, UWEZO_TIERS } from "@/lib/finance-summary";
import { notify } from "@/lib/notify";
import type { Member } from "@/lib/auth";

export type LoanType = "normal" | "table_banking" | "uwezo";

export const LOAN_LABELS: Record<LoanType, string> = {
  normal: "Normal loan",
  table_banking: "Table banking loan",
  uwezo: "Uwezo loan",
};

/** 2/3 of native, paid-up members must approve. */
export async function approvalThreshold(): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(members)
    .where(and(eq(members.isNative, true), eq(members.paid, true)));
  return Math.ceil(((rows[0]?.count ?? 0) * 2) / 3);
}

export type ApplyResult = { id: number; dueOn: string };

export async function applyForLoan(input: {
  memberId: number;
  type: LoanType;
  amount: number;
  purpose?: string;
}): Promise<ApplyResult> {
  const { memberId, type, amount } = input;
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter a loan amount");

  const pending = await db
    .select({ id: loans.id })
    .from(loans)
    .where(and(eq(loans.memberId, memberId), eq(loans.type, type), eq(loans.status, "pending")))
    .limit(1);
  if (pending.length) throw new Error("You already have a pending application for this book");

  let dueOn: string;
  let welfareRequired: number | null = null;

  if (type === "normal") {
    const summary = await getMemberSummary(memberId);
    const limit = normalLoanLimit(summary);
    if (amount > limit) {
      throw new Error(`Your normal loan limit is KSh ${limit.toLocaleString("en-KE")} (2x savings, capped at 500,000)`);
    }
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    dueOn = d.toISOString().slice(0, 10);
  } else if (type === "uwezo") {
    const tier = UWEZO_TIERS.find((t) => t.amount === amount);
    if (!tier) throw new Error("Uwezo loans are fixed at KSh 5,000 or KSh 10,000");
    welfareRequired = tier.welfareRequired;
    const d = new Date();
    d.setMonth(d.getMonth() + 3);
    dueOn = d.toISOString().slice(0, 10);
  } else {
    const shares = await db
      .select({
        balance: sql<string>`coalesce(sum(case when ${tableBankingShares.transactionType} = 'share' then ${tableBankingShares.amount} else -${tableBankingShares.amount} end), 0)`,
      })
      .from(tableBankingShares)
      .where(eq(tableBankingShares.memberId, memberId));
    const balance = Number(shares[0]?.balance ?? 0);
    if (balance <= 0) throw new Error("Buy table banking shares before borrowing from that book");
    const d = new Date();
    d.setMonth(d.getMonth() + 3);
    dueOn = d.toISOString().slice(0, 10);
  }

  const [row] = await db
    .insert(loans)
    .values({
      memberId,
      type,
      amount: decimal(amount),
      welfareContributionRequired: welfareRequired === null ? null : decimal(welfareRequired),
      purpose: input.purpose?.trim() || null,
      status: "pending",
      dueOn,
      balance: decimal(amount),
    })
    .returning({ id: loans.id });

  return { id: row.id, dueOn };
}

/** Loads a loan and checks it belongs to the member (or the caller is admin). */
export async function getLoanForMember(loanId: number, memberId: number) {
  const rows = await db.select().from(loans).where(eq(loans.id, loanId)).limit(1);
  const loan = rows[0];
  if (!loan || loan.memberId !== memberId) throw new Error("Loan not found");
  return loan;
}

export type Voter = Pick<Member, "id" | "name" | "role" | "isAdmin" | "paid" | "isNative">;

/**
 * Record a vote on a pending loan. Office bearers vote from the admin console;
 * members reach the same code through /loans/vote.
 *
 * Rules carried over from the legacy app: approval needs two thirds of native
 * paid-up members, a rejection closes the loan only once that same bar is met,
 * and the Loan Chairperson may approve outright. One vote per member per loan.
 */
export async function castDecision(input: {
  loanId: number;
  admin: Voter;
  vote: "approve" | "reject";
  comment?: string;
}): Promise<{ status: string; approved: boolean; votes: number; threshold: number }> {
  const { loanId, admin, vote } = input;

  const rows = await db.select().from(loans).where(eq(loans.id, loanId)).limit(1);
  const loan = rows[0];
  if (!loan) throw new Error("Loan not found");
  if (loan.status !== "pending") throw new Error(`This loan is already ${loan.status}`);

  // Nobody decides their own application, whatever their role. The old guard
  // only checked this for non-admins, which let a Loan Chairperson approve
  // their own loan outright.
  if (loan.memberId === admin.id) throw new Error("You cannot decide your own application");

  if (!admin.isAdmin) {
    if (!admin.paid) throw new Error("Only paid-up members can vote on loans");
    if (!admin.isNative) throw new Error("Only native members vote on group loans");
  }

  // The Loan Chairperson can approve outright; everyone else votes.
  if (vote === "approve" && admin.role === "Loan Chairperson") {
    const approved = await db
      .update(loans)
      .set({ status: "approved", approvedBy: admin.id, approvalDate: new Date(), updatedAt: new Date() })
      .where(and(eq(loans.id, loanId), eq(loans.status, "pending")))
      .returning({ id: loans.id });
    // Somebody decided it between the read above and this write.
    if (approved.length === 0) throw new Error("This loan was already decided");
    await notifyApplicant(loan.id, loan.memberId, loan.type, loan.amount);
    return { status: "approved", approved: true, votes: 1, threshold: 1 };
  }

  await db
    .insert(loanVotes)
    .values({ loanId, voterId: admin.id, vote, comment: input.comment?.trim() || null })
    .onConflictDoUpdate({
      target: [loanVotes.loanId, loanVotes.voterId],
      set: { vote, comment: input.comment?.trim() || null, votedAt: new Date() },
    });

  const threshold = await approvalThreshold();
  const tally = await db
    .select({
      approve: sql<number>`sum(case when ${loanVotes.vote} = 'approve' then 1 else 0 end)::int`,
      reject: sql<number>`sum(case when ${loanVotes.vote} = 'reject' then 1 else 0 end)::int`,
    })
    .from(loanVotes)
    .where(eq(loanVotes.loanId, loanId));

  const approvals = tally[0]?.approve ?? 0;
  const rejections = tally[0]?.reject ?? 0;

  // One objection must not kill an application the group has not decided on.
  if (vote === "reject" && rejections >= threshold) {
    const rejected = await db
      .update(loans)
      .set({ status: "rejected", rejectionReason: input.comment?.trim() || "Rejected by vote", updatedAt: new Date() })
      .where(and(eq(loans.id, loanId), eq(loans.status, "pending")))
      .returning({ id: loans.id });
    if (rejected.length === 0) return { status: "decided", approved: false, votes: approvals, threshold };
    return { status: "rejected", approved: false, votes: approvals, threshold };
  }

  if (approvals >= threshold) {
    const approved = await db
      .update(loans)
      .set({ status: "approved", approvalDate: new Date(), updatedAt: new Date() })
      .where(and(eq(loans.id, loanId), eq(loans.status, "pending")))
      .returning({ id: loans.id });
    // A concurrent vote already decided it; do not notify twice.
    if (approved.length === 0) return { status: "decided", approved: false, votes: approvals, threshold };
    await notifyApplicant(loan.id, loan.memberId, loan.type, loan.amount);
    return { status: "approved", approved: true, votes: approvals, threshold };
  }

  return { status: "pending", approved: false, votes: approvals, threshold };
}

async function notifyApplicant(loanId: number, memberId: number, type: string, amount: string) {
  const [applicant] = await db.select().from(members).where(eq(members.id, memberId)).limit(1);
  if (!applicant) return;
  await notify(
    { userType: "member", userId: applicant.id, name: applicant.name, email: applicant.email },
    "Loan approved",
    `Your ${LOAN_LABELS[type as LoanType] ?? type} of KSh ${Number(amount).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} has been approved by the group.`,
    "approval",
  ).catch((error) => console.error("loan approval notification failed", loanId, error));
}

/** Pending applications this member may vote on, with the running tally. */
export async function loansAwaitingVote(memberId: number) {
  return db
    .select({
      loan: loans,
      applicantName: members.name,
      myVote: loanVotes.vote,
      approve: sql<number>`(
        select count(*)::int from loan_votes v
        where v.loan_id = ${loans.id} and v.vote = 'approve'
      )`,
      reject: sql<number>`(
        select count(*)::int from loan_votes v
        where v.loan_id = ${loans.id} and v.vote = 'reject'
      )`,
    })
    .from(loans)
    .innerJoin(members, eq(members.id, loans.memberId))
    .leftJoin(loanVotes, and(eq(loanVotes.loanId, loans.id), eq(loanVotes.voterId, memberId)))
    .where(and(eq(loans.status, "pending"), sql`${loans.memberId} <> ${memberId}`))
    .orderBy(loans.requestedAt);
}

/** Applications still waiting for this member's vote (drives the nav badge). */
export async function voteQueueCount(member: Pick<Member, "id" | "paid" | "isNative">): Promise<number> {
  if (!member.paid || !member.isNative) return 0;
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(loans)
    .leftJoin(loanVotes, and(eq(loanVotes.loanId, loans.id), eq(loanVotes.voterId, member.id)))
    .where(
      and(
        eq(loans.status, "pending"),
        sql`${loans.memberId} <> ${member.id}`,
        sql`${loanVotes.id} is null`,
      ),
    );
  return rows[0]?.count ?? 0;
}

export async function disburseLoan(loanId: number, adminId: number): Promise<void> {
  const rows = await db.select().from(loans).where(eq(loans.id, loanId)).limit(1);
  const loan = rows[0];
  if (!loan) throw new Error("Loan not found");
  if (loan.status !== "approved") throw new Error("Only approved loans can be disbursed");

  await db
    .update(loans)
    .set({
      status: "active",
      disbursedOn: new Date().toISOString().slice(0, 10),
      amountDisbursed: loan.amount,
      balance: loan.amount,
      approvedBy: loan.approvedBy ?? adminId,
      updatedAt: new Date(),
    })
    .where(eq(loans.id, loanId));
}

export async function rejectLoan(loanId: number, adminId: number, reason: string): Promise<void> {
  await db
    .update(loans)
    .set({ status: "rejected", approvedBy: adminId, rejectionReason: reason, updatedAt: new Date() })
    .where(and(eq(loans.id, loanId), eq(loans.status, "pending")));
}

export async function listLoansForMember(memberId: number) {
  return db.select().from(loans).where(eq(loans.memberId, memberId)).orderBy(loans.requestedAt);
}

export async function loanVoteCounts(loanIds: number[]) {
  if (loanIds.length === 0) return new Map<number, { approve: number; reject: number }>();
  const rows = await db
    .select({
      loanId: loanVotes.loanId,
      approve: sql<number>`sum(case when ${loanVotes.vote} = 'approve' then 1 else 0 end)::int`,
      reject: sql<number>`sum(case when ${loanVotes.vote} = 'reject' then 1 else 0 end)::int`,
    })
    .from(loanVotes)
    .where(inArray(loanVotes.loanId, loanIds))
    .groupBy(loanVotes.loanId);
  return new Map(rows.map((r) => [r.loanId, { approve: r.approve, reject: r.reject }]));
}

/**
 * 10% penalty on active loans older than three months. The legacy cron ran
 * against normal and uwezo tables only and keyed on request_date.
 */
export async function runPenalties(): Promise<number> {
  const rows = await db
    .select({ id: loans.id, amount: loans.amount })
    .from(loans)
    .where(
      and(
        eq(loans.status, "active"),
        eq(loans.penaltyAccrued, "0"),
        sql`${loans.requestedAt} <= now() - interval '3 months'`,
      ),
    );

  for (const loan of rows) {
    const penalty = Number(loan.amount) * 0.1;
    await db
      .update(loans)
      .set({
        penaltyAccrued: decimal(penalty),
        balance: decimal(Number(loan.amount) + penalty),
        updatedAt: new Date(),
      })
      .where(eq(loans.id, loan.id));
  }
  return rows.length;
}
