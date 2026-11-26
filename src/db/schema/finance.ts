import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { members } from "./identity";
import {
  loanStatus,
  loanType,
  paymentStatus,
  paymentType,
  savingsTxnType,
  shareCycle,
  sharePayoutStatus,
  shareTxnType,
  voteChoice,
  weeklyStatus,
  welfareRequestStatus,
  welfareRequestType,
  welfareType,
} from "./enums";

const money = (name: string) => numeric(name, { precision: 14, scale: 2 });

/** Normal savings book (member deposits and withdrawals). */
export const normalSavings = pgTable(
  "normal_savings",
  {
    id: serial("id").primaryKey(),
    memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
    amount: money("amount").notNull(),
    transactionType: savingsTxnType("transaction_type").notNull(),
    description: text("description"),
    transactionDate: date("transaction_date").notNull().defaultNow(),
    balanceAfter: money("balance_after"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("normal_savings_member_idx").on(t.memberId, t.transactionDate)],
);

/** Table banking book (share purchases and share withdrawals). */
export const tableBankingShares = pgTable(
  "table_banking_shares",
  {
    id: serial("id").primaryKey(),
    memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
    amount: money("amount").notNull(),
    transactionType: shareTxnType("transaction_type").notNull(),
    description: text("description"),
    transactionDate: date("transaction_date").notNull().defaultNow(),
    balanceAfter: money("balance_after"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("table_banking_shares_member_idx").on(t.memberId, t.transactionDate)],
);

/**
 * One loans table for normal, table banking and uwezo products.
 *
 * The MySQL app had three near-identical tables (normal_loans,
 * table_banking_loans, uwezo_loans) and repeated the approval/vote/repayment
 * code for each. That duplication is where most of the production bugs came
 * from: a repayment only updated normal_loans, uwezo penalties were missed by
 * the cron, and `$table = $type . "_loans"` let a request type reach SQL.
 * The product differences are now policy rules, not separate schemas.
 */
export const loans = pgTable(
  "loans",
  {
    id: serial("id").primaryKey(),
    memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
    type: loanType("type").notNull(),
    amount: money("amount").notNull(),
    /** Uwezo only: welfare contribution that must be made before disbursement. */
    welfareContributionRequired: money("welfare_contribution_required"),
    purpose: text("purpose"),
    status: loanStatus("status").notNull().default("pending"),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    approvedBy: integer("approved_by").references(() => members.id, { onDelete: "set null" }),
    approvalDate: timestamp("approval_date", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    disbursedOn: date("disbursed_on"),
    dueOn: date("due_on"),
    amountDisbursed: money("amount_disbursed"),
    amountRepaid: money("amount_repaid").notNull().default("0"),
    balance: money("balance").notNull().default("0"),
    penalty: money("penalty").notNull().default("0"),
    penaltyAccrued: money("penalty_accrued").notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("loans_member_idx").on(t.memberId),
    index("loans_status_idx").on(t.status, t.type),
    index("loans_due_idx").on(t.dueOn),
  ],
);

/**
 * Repayments always point at the loan they settle. The old table stored only a
 * `loan_type` string and sometimes no loan_id at all, so a repayment could not
 * be traced back to a loan.
 */
export const loanRepayments = pgTable(
  "loan_repayments",
  {
    id: serial("id").primaryKey(),
    loanId: integer("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
    memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
    amount: money("amount").notNull(),
    repaymentDate: date("repayment_date").notNull().defaultNow(),
    paymentMethod: varchar("payment_method", { length: 30 }).notNull().default("mpesa"),
    referenceNumber: varchar("reference_number", { length: 64 }),
    recordedBy: integer("recorded_by").references(() => members.id, { onDelete: "set null" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("loan_repayments_loan_idx").on(t.loanId),
    index("loan_repayments_member_idx").on(t.memberId, t.repaymentDate),
  ],
);

/** Democratic approval: 2/3 of native paid-up members. */
export const loanVotes = pgTable(
  "loan_votes",
  {
    id: serial("id").primaryKey(),
    loanId: integer("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
    voterId: integer("voter_id").notNull().references(() => members.id, { onDelete: "cascade" }),
    vote: voteChoice("vote").notNull(),
    comment: text("comment"),
    votedAt: timestamp("voted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("loan_votes_loan_voter_key").on(t.loanId, t.voterId)],
);

/** STK Push requests awaiting a callback. */
export const pendingPayments = pgTable(
  "pending_payments",
  {
    id: serial("id").primaryKey(),
    memberId: integer("member_id").references(() => members.id, { onDelete: "cascade" }),
    amount: money("amount").notNull(),
    paymentType: paymentType("payment_type").notNull(),
    /** Which payment adapter created this request ("daraja", "payhero", ...). */
    provider: varchar("provider", { length: 40 }).notNull().default("manual"),
    /** Provider-side id used to match the webhook (Daraja: CheckoutRequestID). */
    checkoutRequestId: varchar("checkout_request_id", { length: 64 }).notNull(),
    merchantRequestId: varchar("merchant_request_id", { length: 64 }),
    mpesaReceipt: varchar("mpesa_receipt", { length: 32 }),
    status: paymentStatus("status").notNull().default("pending"),
    resultDesc: text("result_desc"),
    phoneNumber: varchar("phone_number", { length: 20 }),
    /** loan this payment settles, when payment_type is loan_repayment */
    loanId: integer("loan_id").references(() => loans.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("pending_payments_checkout_key").on(t.checkoutRequestId),
    index("pending_payments_member_idx").on(t.memberId, t.status),
  ],
);

export const weeklyContributions = pgTable(
  "weekly_contributions",
  {
    id: serial("id").primaryKey(),
    memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
    amount: money("amount").notNull(),
    weekNumber: integer("week_number").notNull(),
    year: integer("year").notNull(),
    contributionDate: date("contribution_date").notNull().defaultNow(),
    status: weeklyStatus("status").notNull().default("pending"),
    paidDate: timestamp("paid_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("weekly_contributions_member_week_key").on(t.memberId, t.weekNumber, t.year)],
);

export const welfareContributions = pgTable(
  "welfare_contributions",
  {
    id: serial("id").primaryKey(),
    memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
    amount: money("amount").notNull(),
    contributionType: welfareType("contribution_type").notNull().default("normal"),
    description: text("description"),
    contributionDate: date("contribution_date").notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("welfare_contributions_member_idx").on(t.memberId)],
);

export const welfareRequests = pgTable(
  "welfare_requests",
  {
    id: serial("id").primaryKey(),
    memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
    requestType: welfareRequestType("request_type").notNull(),
    amountRequested: money("amount_requested").notNull(),
    description: text("description"),
    status: welfareRequestStatus("status").notNull().default("pending"),
    approvedBy: integer("approved_by").references(() => members.id, { onDelete: "set null" }),
    approvalDate: timestamp("approval_date", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    amountApproved: money("amount_approved"),
    amountPaid: money("amount_paid"),
    paymentDate: date("payment_date"),
    paymentMethod: varchar("payment_method", { length: 30 }),
    paymentReference: varchar("payment_reference", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("welfare_requests_member_idx").on(t.memberId), index("welfare_requests_status_idx").on(t.status)],
);

/** Dividend / share-out runs, one row per member per cycle. */
export const shareOutHistory = pgTable(
  "share_out_history",
  {
    id: serial("id").primaryKey(),
    memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
    cycleType: shareCycle("cycle_type").notNull().default("yearly"),
    cycleYear: integer("cycle_year").notNull(),
    amountPaid: money("amount_paid").notNull(),
    payoutMethod: varchar("payout_method", { length: 20 }).notNull(),
    payoutStatus: sharePayoutStatus("payout_status").notNull().default("pending"),
    transactionReference: varchar("transaction_reference", { length: 64 }),
    processedBy: integer("processed_by").references(() => members.id, { onDelete: "set null" }),
    shareOutDate: timestamp("share_out_date", { withTimezone: true }).notNull().defaultNow(),
    mpesaConversationId: varchar("mpesa_conversation_id", { length: 64 }),
    mpesaOriginatorId: varchar("mpesa_originator_id", { length: 64 }),
  },
  (t) => [uniqueIndex("share_out_history_member_cycle_key").on(t.memberId, t.cycleType, t.cycleYear)],
);

/** Manual share entries carried over from the legacy `sharing_out` table. */
export const sharingOut = pgTable("sharing_out", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
  shareType: varchar("share_type", { length: 30 }).notNull(),
  period: varchar("period", { length: 30 }),
  totalShares: money("total_shares").notNull().default("0"),
  totalInterest: money("total_interest").notNull().default("0"),
  totalAmount: money("total_amount").notNull().default("0"),
  shareDate: date("share_date").notNull().defaultNow(),
  paymentMethod: varchar("payment_method", { length: 20 }),
  paymentReference: varchar("payment_reference", { length: 64 }),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Friendly-loan style welfare pools used by the treasurer. */
export const friendlyLoans = pgTable("friendly_loans", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
  amount: money("amount").notNull(),
  repaid: money("repaid").notNull().default("0"),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  settledAt: timestamp("settled_at", { withTimezone: true }),
});

export const rateLimits = pgTable(
  "rate_limits",
  {
    id: serial("id").primaryKey(),
    actionType: varchar("action_type", { length: 40 }).notNull(),
    identifier: varchar("identifier", { length: 190 }).notNull(),
    attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("rate_limits_lookup_idx").on(t.actionType, t.identifier, t.attemptedAt)],
);

export const securityLog = pgTable("security_log", {
  id: serial("id").primaryKey(),
  eventType: varchar("event_type", { length: 60 }).notNull(),
  userType: varchar("user_type", { length: 20 }),
  userId: integer("user_id"),
  ipAddress: varchar("ip_address", { length: 64 }),
  userAgent: text("user_agent"),
  details: text("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const featureFlags = pgTable("feature_flags", {
  key: varchar("key", { length: 60 }).primaryKey(),
  enabled: boolean("enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
