import { pgEnum } from "drizzle-orm/pg-core";

/**
 * Enums mirror the MySQL app's enum columns one-for-one, so imported data and
 * the original business rules keep the same vocabulary.
 */
export const memberStatus = pgEnum("member_status", ["active", "inactive", "suspended"]);
export const payoutPreference = pgEnum("payout_preference", ["mpesa", "cash", "savings"]);

export const loanType = pgEnum("loan_type", ["normal", "table_banking", "uwezo"]);
export const loanStatus = pgEnum("loan_status", [
  "pending",
  "approved",
  "rejected",
  "active",
  "completed",
  "defaulted",
]);
export const voteChoice = pgEnum("vote_choice", ["approve", "reject"]);

export const savingsTxnType = pgEnum("savings_txn_type", ["deposit", "withdrawal"]);
export const shareTxnType = pgEnum("share_txn_type", ["share", "withdrawal"]);
export const weeklyStatus = pgEnum("weekly_status", ["paid", "pending", "late"]);

export const paymentType = pgEnum("payment_type", [
  "normal_savings",
  "welfare",
  "table_banking",
  "weekly",
  "loan_repayment",
  "registration",
  "community_deposit",
  "community_repayment",
]);
export const paymentStatus = pgEnum("payment_status", [
  "pending",
  "completed",
  "failed",
  "cancelled",
]);

export const welfareType = pgEnum("welfare_type", [
  "normal",
  "friendly",
]);
export const welfareRequestType = pgEnum("welfare_request_type", [
  "death_member",
  "death_parent",
  "death_child",
  "emergency",
  "other",
]);
export const welfareRequestStatus = pgEnum("welfare_request_status", [
  "pending",
  "approved",
  "rejected",
  "paid",
]);

export const attendanceStatus = pgEnum("attendance_status", [
  "present",
  "absent",
  "excused",
  "late",
]);
export const meetingType = pgEnum("meeting_type", ["weekly", "special", "annual_general"]);
export const meetingStatus = pgEnum("meeting_status", [
  "scheduled",
  "ongoing",
  "completed",
  "cancelled",
]);
export const announcementPriority = pgEnum("announcement_priority", [
  "normal",
  "important",
  "urgent",
]);

export const shareCycle = pgEnum("share_cycle", ["yearly", "quarterly"]);
export const sharePayoutStatus = pgEnum("share_payout_status", [
  "pending",
  "completed",
  "failed",
]);

export const userType = pgEnum("user_type", ["member", "customer"]);

export const communityCustomerStatus = pgEnum("community_customer_status", [
  "active",
  "suspended",
]);
export const communityProductType = pgEnum("community_product_type", [
  "saving_scheme",
  "okoa_loan",
  "custom",
]);
export const communityLoanStatus = pgEnum("community_loan_status", [
  "pending",
  "approved",
  "rejected",
  "completed",
  "defaulted",
]);
export const communityDecision = pgEnum("community_decision", ["approved", "rejected"]);
export const communityWithdrawalStatus = pgEnum("community_withdrawal_status", [
  "pending",
  "approved",
  "rejected",
]);
