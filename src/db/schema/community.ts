import {
  boolean,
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
import {
  communityCustomerStatus,
  communityDecision,
  communityLoanStatus,
  communityProductType,
  communityWithdrawalStatus,
  savingsTxnType,
  userType,
} from "./enums";

const money = (name: string) => numeric(name, { precision: 14, scale: 2 });

/** The community lending book: paying customers, separate from SHG members. */
export const communityCustomers = pgTable(
  "community_customers",
  {
    id: serial("id").primaryKey(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phoneNumber: varchar("phone_number", { length: 20 }).notNull(),
    nationalId: varchar("national_id", { length: 32 }).notNull(),
    email: varchar("email", { length: 190 }),
    passwordHash: text("password_hash").notNull(),
    status: communityCustomerStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("community_customers_phone_key").on(t.phoneNumber),
    uniqueIndex("community_customers_national_id_key").on(t.nationalId),
  ],
);

export const communityProducts = pgTable("community_products", {
  id: serial("id").primaryKey(),
  productName: varchar("product_name", { length: 120 }).notNull(),
  productType: communityProductType("product_type").notNull(),
  description: text("description"),
  minimumAmount: money("minimum_amount").notNull().default("0"),
  maximumAmount: money("maximum_amount").notNull().default("0"),
  interestRate: numeric("interest_rate", { precision: 6, scale: 2 }).notNull().default("0"),
  penaltyRate: numeric("penalty_rate", { precision: 6, scale: 2 }).notNull().default("0"),
  durationInMonths: integer("duration_in_months").notNull().default(1),
  requiresApproval: boolean("requires_approval").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const communityLoans = pgTable(
  "community_loans",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id").notNull().references(() => communityCustomers.id, { onDelete: "cascade" }),
    productId: integer("product_id").notNull().references(() => communityProducts.id),
    amount: money("amount").notNull(),
    interestAmount: money("interest_amount").notNull().default("0"),
    totalRepayable: money("total_repayable").notNull().default("0"),
    amountRepaid: money("amount_repaid").notNull().default("0"),
    penaltyAccrued: money("penalty_accrued").notNull().default("0"),
    status: communityLoanStatus("status").notNull().default("pending"),
    approvedBy: integer("approved_by").references(() => communityCustomers.id, { onDelete: "set null" }),
    dueDate: varchar("due_date", { length: 10 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("community_loans_customer_idx").on(t.customerId), index("community_loans_status_idx").on(t.status)],
);

export const communityLoanApprovals = pgTable("community_loan_approvals", {
  id: serial("id").primaryKey(),
  loanId: integer("loan_id").notNull().references(() => communityLoans.id, { onDelete: "cascade" }),
  approvedBy: integer("approved_by").references(() => communityCustomers.id, { onDelete: "set null" }),
  decision: communityDecision("decision").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const communityLoanRepayments = pgTable(
  "community_loan_repayments",
  {
    id: serial("id").primaryKey(),
    loanId: integer("loan_id").notNull().references(() => communityLoans.id, { onDelete: "cascade" }),
    amount: money("amount").notNull(),
    paymentMethod: varchar("payment_method", { length: 30 }).notNull().default("mpesa"),
    referenceCode: varchar("reference_code", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("community_loan_repayments_loan_idx").on(t.loanId)],
);

export const communitySavings = pgTable(
  "community_savings",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id").notNull().references(() => communityCustomers.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => communityProducts.id),
    amount: money("amount").notNull(),
    transactionType: savingsTxnType("transaction_type").notNull(),
    referenceCode: varchar("reference_code", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("community_savings_customer_idx").on(t.customerId)],
);

export const communityWithdrawalRequests = pgTable(
  "community_withdrawal_requests",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id").notNull().references(() => communityCustomers.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => communityProducts.id),
    amount: money("amount").notNull(),
    referenceCode: varchar("reference_code", { length: 64 }),
    status: communityWithdrawalStatus("status").notNull().default("pending"),
    adminComment: text("admin_comment"),
    approvedBy: integer("approved_by").references(() => communityCustomers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("community_withdrawals_status_idx").on(t.status)],
);

/** Staged STK flows for the community portal; promoted on callback. */
export const communityPendingDeposits = pgTable(
  "community_pending_deposits",
  {
    id: serial("id").primaryKey(),
    token: varchar("token", { length: 64 }).notNull(),
    customerId: integer("customer_id").notNull(),
    productId: integer("product_id"),
    amount: money("amount").notNull(),
    checkoutRequestId: varchar("checkout_request_id", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("community_pending_deposits_token_key").on(t.token)],
);

export const communityPendingRepayments = pgTable(
  "community_pending_repayments",
  {
    id: serial("id").primaryKey(),
    token: varchar("token", { length: 64 }).notNull(),
    customerId: integer("customer_id").notNull(),
    loanId: integer("loan_id").notNull(),
    amount: money("amount").notNull(),
    checkoutRequestId: varchar("checkout_request_id", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("community_pending_repayments_token_key").on(t.token)],
);

export const communityPendingRegistrations = pgTable(
  "community_pending_registrations",
  {
    id: serial("id").primaryKey(),
    token: varchar("token", { length: 64 }).notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phoneNumber: varchar("phone_number", { length: 20 }).notNull(),
    nationalId: varchar("national_id", { length: 32 }).notNull(),
    email: varchar("email", { length: 190 }),
    passwordHash: text("password_hash").notNull(),
    checkoutRequestId: varchar("checkout_request_id", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("community_pending_registrations_token_key").on(t.token)],
);

export const communityPasswordResets = pgTable(
  "community_password_resets",
  {
    id: serial("id").primaryKey(),
    token: varchar("token", { length: 64 }).notNull(),
    customerId: integer("customer_id").references(() => communityCustomers.id, { onDelete: "cascade" }),
    phoneNumber: varchar("phone_number", { length: 20 }),
    checkoutRequestId: varchar("checkout_request_id", { length: 64 }),
    verified: boolean("verified").notNull().default(false),
    used: boolean("used").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("community_password_resets_token_key").on(t.token)],
);

export const communityAuditLogs = pgTable("community_audit_logs", {
  id: serial("id").primaryKey(),
  userType: userType("user_type").notNull().default("customer"),
  userId: integer("user_id"),
  action: varchar("action", { length: 120 }).notNull(),
  details: text("details"),
  ipAddress: varchar("ip_address", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const communitySecurityLog = pgTable("community_security_log", {
  id: serial("id").primaryKey(),
  eventType: varchar("event_type", { length: 60 }).notNull(),
  customerId: integer("customer_id"),
  ipAddress: varchar("ip_address", { length: 64 }),
  userAgent: text("user_agent"),
  details: text("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
