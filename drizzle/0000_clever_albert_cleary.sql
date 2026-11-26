CREATE TYPE "public"."announcement_priority" AS ENUM('normal', 'important', 'urgent');--> statement-breakpoint
CREATE TYPE "public"."attendance_status" AS ENUM('present', 'absent', 'excused', 'late');--> statement-breakpoint
CREATE TYPE "public"."community_customer_status" AS ENUM('active', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."community_decision" AS ENUM('approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."community_loan_status" AS ENUM('pending', 'approved', 'rejected', 'completed', 'defaulted');--> statement-breakpoint
CREATE TYPE "public"."community_product_type" AS ENUM('saving_scheme', 'okoa_loan', 'custom');--> statement-breakpoint
CREATE TYPE "public"."community_withdrawal_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."loan_status" AS ENUM('pending', 'approved', 'rejected', 'active', 'completed', 'defaulted');--> statement-breakpoint
CREATE TYPE "public"."loan_type" AS ENUM('normal', 'table_banking', 'uwezo');--> statement-breakpoint
CREATE TYPE "public"."meeting_status" AS ENUM('scheduled', 'ongoing', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."meeting_type" AS ENUM('weekly', 'special', 'annual_general');--> statement-breakpoint
CREATE TYPE "public"."member_status" AS ENUM('active', 'inactive', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('pending', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."payment_type" AS ENUM('normal_savings', 'welfare', 'table_banking', 'weekly', 'loan_repayment', 'registration', 'community_deposit', 'community_repayment');--> statement-breakpoint
CREATE TYPE "public"."payout_preference" AS ENUM('mpesa', 'cash', 'savings');--> statement-breakpoint
CREATE TYPE "public"."savings_txn_type" AS ENUM('deposit', 'withdrawal');--> statement-breakpoint
CREATE TYPE "public"."share_cycle" AS ENUM('yearly', 'quarterly');--> statement-breakpoint
CREATE TYPE "public"."share_payout_status" AS ENUM('pending', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."share_txn_type" AS ENUM('share', 'withdrawal');--> statement-breakpoint
CREATE TYPE "public"."user_type" AS ENUM('member', 'customer');--> statement-breakpoint
CREATE TYPE "public"."vote_choice" AS ENUM('approve', 'reject');--> statement-breakpoint
CREATE TYPE "public"."weekly_status" AS ENUM('paid', 'pending', 'late');--> statement-breakpoint
CREATE TYPE "public"."welfare_request_status" AS ENUM('pending', 'approved', 'rejected', 'paid');--> statement-breakpoint
CREATE TYPE "public"."welfare_request_type" AS ENUM('death_member', 'death_parent', 'death_child', 'emergency', 'other');--> statement-breakpoint
CREATE TYPE "public"."welfare_type" AS ENUM('normal', 'friendly');--> statement-breakpoint
CREATE TABLE "admin_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer,
	"action" varchar(120) NOT NULL,
	"details" text,
	"ip_address" varchar(64),
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "login_attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_type" "user_type" DEFAULT 'member' NOT NULL,
	"identifier" varchar(190) NOT NULL,
	"succeeded" boolean DEFAULT false NOT NULL,
	"ip_address" varchar(64),
	"attempted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(160) NOT NULL,
	"national_id" varchar(32) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"email" varchar(190),
	"password_hash" text NOT NULL,
	"role" varchar(60) DEFAULT 'Member' NOT NULL,
	"is_admin" boolean DEFAULT false NOT NULL,
	"is_native" boolean DEFAULT true NOT NULL,
	"status" "member_status" DEFAULT 'active' NOT NULL,
	"paid" boolean DEFAULT false NOT NULL,
	"payout_preference" "payout_preference" DEFAULT 'mpesa' NOT NULL,
	"joined_date" date DEFAULT now() NOT NULL,
	"last_login" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_type" "user_type" DEFAULT 'member' NOT NULL,
	"user_id" integer NOT NULL,
	"title" varchar(200) NOT NULL,
	"message" text NOT NULL,
	"type" varchar(40) DEFAULT 'general' NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"email_sent" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "password_resets" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_type" "user_type" DEFAULT 'member' NOT NULL,
	"user_id" integer NOT NULL,
	"phone" varchar(20),
	"token" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pending_registrations" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" varchar(64) NOT NULL,
	"name" varchar(160) NOT NULL,
	"national_id" varchar(32) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"password_hash" text NOT NULL,
	"checkout_request_id" varchar(64),
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"user_type" "user_type" NOT NULL,
	"user_id" integer NOT NULL,
	"ip_address" varchar(64),
	"user_agent" text,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feature_flags" (
	"key" varchar(60) PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "friendly_loans" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"repaid" numeric(14, 2) DEFAULT '0' NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"settled_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "loan_repayments" (
	"id" serial PRIMARY KEY NOT NULL,
	"loan_id" integer NOT NULL,
	"member_id" integer NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"repayment_date" date DEFAULT now() NOT NULL,
	"payment_method" varchar(30) DEFAULT 'mpesa' NOT NULL,
	"reference_number" varchar(64),
	"recorded_by" integer,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loan_votes" (
	"id" serial PRIMARY KEY NOT NULL,
	"loan_id" integer NOT NULL,
	"voter_id" integer NOT NULL,
	"vote" "vote_choice" NOT NULL,
	"comment" text,
	"voted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loans" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"type" "loan_type" NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"welfare_contribution_required" numeric(14, 2),
	"purpose" text,
	"status" "loan_status" DEFAULT 'pending' NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"approved_by" integer,
	"approval_date" timestamp with time zone,
	"rejection_reason" text,
	"disbursed_on" date,
	"due_on" date,
	"amount_disbursed" numeric(14, 2),
	"amount_repaid" numeric(14, 2) DEFAULT '0' NOT NULL,
	"balance" numeric(14, 2) DEFAULT '0' NOT NULL,
	"penalty" numeric(14, 2) DEFAULT '0' NOT NULL,
	"penalty_accrued" numeric(14, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "normal_savings" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"transaction_type" "savings_txn_type" NOT NULL,
	"description" text,
	"transaction_date" date DEFAULT now() NOT NULL,
	"balance_after" numeric(14, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pending_payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer,
	"amount" numeric(14, 2) NOT NULL,
	"payment_type" "payment_type" NOT NULL,
	"checkout_request_id" varchar(64) NOT NULL,
	"merchant_request_id" varchar(64),
	"mpesa_receipt" varchar(32),
	"status" "payment_status" DEFAULT 'pending' NOT NULL,
	"result_desc" text,
	"phone_number" varchar(20),
	"loan_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"id" serial PRIMARY KEY NOT NULL,
	"action_type" varchar(40) NOT NULL,
	"identifier" varchar(190) NOT NULL,
	"attempted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "security_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_type" varchar(60) NOT NULL,
	"user_type" varchar(20),
	"user_id" integer,
	"ip_address" varchar(64),
	"user_agent" text,
	"details" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "share_out_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"cycle_type" "share_cycle" DEFAULT 'yearly' NOT NULL,
	"cycle_year" integer NOT NULL,
	"amount_paid" numeric(14, 2) NOT NULL,
	"payout_method" varchar(20) NOT NULL,
	"payout_status" "share_payout_status" DEFAULT 'pending' NOT NULL,
	"transaction_reference" varchar(64),
	"processed_by" integer,
	"share_out_date" timestamp with time zone DEFAULT now() NOT NULL,
	"mpesa_conversation_id" varchar(64),
	"mpesa_originator_id" varchar(64)
);
--> statement-breakpoint
CREATE TABLE "sharing_out" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"share_type" varchar(30) NOT NULL,
	"period" varchar(30),
	"total_shares" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_interest" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"share_date" date DEFAULT now() NOT NULL,
	"payment_method" varchar(20),
	"payment_reference" varchar(64),
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "table_banking_shares" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"transaction_type" "share_txn_type" NOT NULL,
	"description" text,
	"transaction_date" date DEFAULT now() NOT NULL,
	"balance_after" numeric(14, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weekly_contributions" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"week_number" integer NOT NULL,
	"year" integer NOT NULL,
	"contribution_date" date DEFAULT now() NOT NULL,
	"status" "weekly_status" DEFAULT 'pending' NOT NULL,
	"paid_date" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "welfare_contributions" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"contribution_type" "welfare_type" DEFAULT 'normal' NOT NULL,
	"description" text,
	"contribution_date" date DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "welfare_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"request_type" "welfare_request_type" NOT NULL,
	"amount_requested" numeric(14, 2) NOT NULL,
	"description" text,
	"status" "welfare_request_status" DEFAULT 'pending' NOT NULL,
	"approved_by" integer,
	"approval_date" timestamp with time zone,
	"rejection_reason" text,
	"amount_approved" numeric(14, 2),
	"amount_paid" numeric(14, 2),
	"payment_date" date,
	"payment_method" varchar(30),
	"payment_reference" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "announcements" (
	"id" serial PRIMARY KEY NOT NULL,
	"admin_id" integer,
	"title" varchar(200) NOT NULL,
	"message" text NOT NULL,
	"priority" "announcement_priority" DEFAULT 'normal' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance" (
	"id" serial PRIMARY KEY NOT NULL,
	"meeting_id" integer,
	"member_id" integer NOT NULL,
	"meeting_date" date NOT NULL,
	"status" "attendance_status" NOT NULL,
	"arrival_time" time,
	"apology_text" text,
	"notes" text,
	"recorded_by" integer,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text,
	"event_date" date NOT NULL,
	"location" varchar(160),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meeting_minutes" (
	"id" serial PRIMARY KEY NOT NULL,
	"meeting_id" integer,
	"meeting_date" date NOT NULL,
	"recorder_id" integer,
	"minutes_text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meetings" (
	"id" serial PRIMARY KEY NOT NULL,
	"meeting_date" date NOT NULL,
	"meeting_type" "meeting_type" DEFAULT 'weekly' NOT NULL,
	"venue" varchar(160),
	"agenda" text,
	"minutes" text,
	"chairperson_id" integer,
	"secretary_id" integer,
	"status" "meeting_status" DEFAULT 'scheduled' NOT NULL,
	"created_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_audit_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_type" "user_type" DEFAULT 'customer' NOT NULL,
	"user_id" integer,
	"action" varchar(120) NOT NULL,
	"details" text,
	"ip_address" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_customers" (
	"id" serial PRIMARY KEY NOT NULL,
	"full_name" varchar(160) NOT NULL,
	"phone_number" varchar(20) NOT NULL,
	"national_id" varchar(32) NOT NULL,
	"email" varchar(190),
	"password_hash" text NOT NULL,
	"status" "community_customer_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_loan_approvals" (
	"id" serial PRIMARY KEY NOT NULL,
	"loan_id" integer NOT NULL,
	"approved_by" integer,
	"decision" "community_decision" NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_loan_repayments" (
	"id" serial PRIMARY KEY NOT NULL,
	"loan_id" integer NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"payment_method" varchar(30) DEFAULT 'mpesa' NOT NULL,
	"reference_code" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_loans" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"interest_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_repayable" numeric(14, 2) DEFAULT '0' NOT NULL,
	"amount_repaid" numeric(14, 2) DEFAULT '0' NOT NULL,
	"penalty_accrued" numeric(14, 2) DEFAULT '0' NOT NULL,
	"status" "community_loan_status" DEFAULT 'pending' NOT NULL,
	"approved_by" integer,
	"due_date" varchar(10),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_password_resets" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" varchar(64) NOT NULL,
	"customer_id" integer,
	"phone_number" varchar(20),
	"checkout_request_id" varchar(64),
	"verified" boolean DEFAULT false NOT NULL,
	"used" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_pending_deposits" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" varchar(64) NOT NULL,
	"customer_id" integer NOT NULL,
	"product_id" integer,
	"amount" numeric(14, 2) NOT NULL,
	"checkout_request_id" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_pending_registrations" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" varchar(64) NOT NULL,
	"full_name" varchar(160) NOT NULL,
	"phone_number" varchar(20) NOT NULL,
	"national_id" varchar(32) NOT NULL,
	"email" varchar(190),
	"password_hash" text NOT NULL,
	"checkout_request_id" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_pending_repayments" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" varchar(64) NOT NULL,
	"customer_id" integer NOT NULL,
	"loan_id" integer NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"checkout_request_id" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_products" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_name" varchar(120) NOT NULL,
	"product_type" "community_product_type" NOT NULL,
	"description" text,
	"minimum_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"maximum_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"interest_rate" numeric(6, 2) DEFAULT '0' NOT NULL,
	"penalty_rate" numeric(6, 2) DEFAULT '0' NOT NULL,
	"duration_in_months" integer DEFAULT 1 NOT NULL,
	"requires_approval" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_savings" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_id" integer NOT NULL,
	"product_id" integer,
	"amount" numeric(14, 2) NOT NULL,
	"transaction_type" "savings_txn_type" NOT NULL,
	"reference_code" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_security_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_type" varchar(60) NOT NULL,
	"customer_id" integer,
	"ip_address" varchar(64),
	"user_agent" text,
	"details" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_withdrawal_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_id" integer NOT NULL,
	"product_id" integer,
	"amount" numeric(14, 2) NOT NULL,
	"reference_code" varchar(64),
	"status" "community_withdrawal_status" DEFAULT 'pending' NOT NULL,
	"admin_comment" text,
	"approved_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "friendly_loans" ADD CONSTRAINT "friendly_loans_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan_repayments" ADD CONSTRAINT "loan_repayments_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan_repayments" ADD CONSTRAINT "loan_repayments_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan_repayments" ADD CONSTRAINT "loan_repayments_recorded_by_members_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan_votes" ADD CONSTRAINT "loan_votes_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan_votes" ADD CONSTRAINT "loan_votes_voter_id_members_id_fk" FOREIGN KEY ("voter_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loans" ADD CONSTRAINT "loans_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loans" ADD CONSTRAINT "loans_approved_by_members_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "normal_savings" ADD CONSTRAINT "normal_savings_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_payments" ADD CONSTRAINT "pending_payments_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_payments" ADD CONSTRAINT "pending_payments_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "share_out_history" ADD CONSTRAINT "share_out_history_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "share_out_history" ADD CONSTRAINT "share_out_history_processed_by_members_id_fk" FOREIGN KEY ("processed_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sharing_out" ADD CONSTRAINT "sharing_out_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "table_banking_shares" ADD CONSTRAINT "table_banking_shares_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_contributions" ADD CONSTRAINT "weekly_contributions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "welfare_contributions" ADD CONSTRAINT "welfare_contributions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "welfare_requests" ADD CONSTRAINT "welfare_requests_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "welfare_requests" ADD CONSTRAINT "welfare_requests_approved_by_members_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_admin_id_members_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_meeting_id_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_recorded_by_members_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meeting_minutes" ADD CONSTRAINT "meeting_minutes_meeting_id_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meeting_minutes" ADD CONSTRAINT "meeting_minutes_recorder_id_members_id_fk" FOREIGN KEY ("recorder_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_chairperson_id_members_id_fk" FOREIGN KEY ("chairperson_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_secretary_id_members_id_fk" FOREIGN KEY ("secretary_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_created_by_members_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_loan_approvals" ADD CONSTRAINT "community_loan_approvals_loan_id_community_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."community_loans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_loan_approvals" ADD CONSTRAINT "community_loan_approvals_approved_by_community_customers_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."community_customers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_loan_repayments" ADD CONSTRAINT "community_loan_repayments_loan_id_community_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."community_loans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_loans" ADD CONSTRAINT "community_loans_customer_id_community_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."community_customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_loans" ADD CONSTRAINT "community_loans_product_id_community_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."community_products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_loans" ADD CONSTRAINT "community_loans_approved_by_community_customers_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."community_customers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_password_resets" ADD CONSTRAINT "community_password_resets_customer_id_community_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."community_customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_savings" ADD CONSTRAINT "community_savings_customer_id_community_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."community_customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_savings" ADD CONSTRAINT "community_savings_product_id_community_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."community_products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_withdrawal_requests" ADD CONSTRAINT "community_withdrawal_requests_customer_id_community_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."community_customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_withdrawal_requests" ADD CONSTRAINT "community_withdrawal_requests_product_id_community_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."community_products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_withdrawal_requests" ADD CONSTRAINT "community_withdrawal_requests_approved_by_community_customers_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."community_customers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_logs_member_idx" ON "admin_logs" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "login_attempts_identifier_idx" ON "login_attempts" USING btree ("identifier","attempted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "members_national_id_key" ON "members" USING btree ("national_id");--> statement-breakpoint
CREATE UNIQUE INDEX "members_phone_key" ON "members" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "members_status_idx" ON "members" USING btree ("status");--> statement-breakpoint
CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_type","user_id","is_read");--> statement-breakpoint
CREATE UNIQUE INDEX "password_resets_token_key" ON "password_resets" USING btree ("token");--> statement-breakpoint
CREATE UNIQUE INDEX "pending_registrations_token_key" ON "pending_registrations" USING btree ("token");--> statement-breakpoint
CREATE INDEX "pending_registrations_phone_idx" ON "pending_registrations" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_type","user_id");--> statement-breakpoint
CREATE INDEX "sessions_expiry_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "loan_repayments_loan_idx" ON "loan_repayments" USING btree ("loan_id");--> statement-breakpoint
CREATE INDEX "loan_repayments_member_idx" ON "loan_repayments" USING btree ("member_id","repayment_date");--> statement-breakpoint
CREATE UNIQUE INDEX "loan_votes_loan_voter_key" ON "loan_votes" USING btree ("loan_id","voter_id");--> statement-breakpoint
CREATE INDEX "loans_member_idx" ON "loans" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "loans_status_idx" ON "loans" USING btree ("status","type");--> statement-breakpoint
CREATE INDEX "loans_due_idx" ON "loans" USING btree ("due_on");--> statement-breakpoint
CREATE INDEX "normal_savings_member_idx" ON "normal_savings" USING btree ("member_id","transaction_date");--> statement-breakpoint
CREATE UNIQUE INDEX "pending_payments_checkout_key" ON "pending_payments" USING btree ("checkout_request_id");--> statement-breakpoint
CREATE INDEX "pending_payments_member_idx" ON "pending_payments" USING btree ("member_id","status");--> statement-breakpoint
CREATE INDEX "rate_limits_lookup_idx" ON "rate_limits" USING btree ("action_type","identifier","attempted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "share_out_history_member_cycle_key" ON "share_out_history" USING btree ("member_id","cycle_type","cycle_year");--> statement-breakpoint
CREATE INDEX "table_banking_shares_member_idx" ON "table_banking_shares" USING btree ("member_id","transaction_date");--> statement-breakpoint
CREATE UNIQUE INDEX "weekly_contributions_member_week_key" ON "weekly_contributions" USING btree ("member_id","week_number","year");--> statement-breakpoint
CREATE INDEX "welfare_contributions_member_idx" ON "welfare_contributions" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "welfare_requests_member_idx" ON "welfare_requests" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "welfare_requests_status_idx" ON "welfare_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "announcements_created_idx" ON "announcements" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_member_date_key" ON "attendance" USING btree ("member_id","meeting_date");--> statement-breakpoint
CREATE INDEX "attendance_meeting_idx" ON "attendance" USING btree ("meeting_id");--> statement-breakpoint
CREATE INDEX "meetings_date_idx" ON "meetings" USING btree ("meeting_date");--> statement-breakpoint
CREATE UNIQUE INDEX "community_customers_phone_key" ON "community_customers" USING btree ("phone_number");--> statement-breakpoint
CREATE UNIQUE INDEX "community_customers_national_id_key" ON "community_customers" USING btree ("national_id");--> statement-breakpoint
CREATE INDEX "community_loan_repayments_loan_idx" ON "community_loan_repayments" USING btree ("loan_id");--> statement-breakpoint
CREATE INDEX "community_loans_customer_idx" ON "community_loans" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "community_loans_status_idx" ON "community_loans" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "community_password_resets_token_key" ON "community_password_resets" USING btree ("token");--> statement-breakpoint
CREATE UNIQUE INDEX "community_pending_deposits_token_key" ON "community_pending_deposits" USING btree ("token");--> statement-breakpoint
CREATE UNIQUE INDEX "community_pending_registrations_token_key" ON "community_pending_registrations" USING btree ("token");--> statement-breakpoint
CREATE UNIQUE INDEX "community_pending_repayments_token_key" ON "community_pending_repayments" USING btree ("token");--> statement-breakpoint
CREATE INDEX "community_savings_customer_idx" ON "community_savings" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "community_withdrawals_status_idx" ON "community_withdrawal_requests" USING btree ("status");