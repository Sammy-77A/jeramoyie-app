import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import {
  memberStatus,
  payoutPreference,
  userType,
} from "./enums";

/**
 * Members are the SHG members: savers and borrowers, some of whom are office
 * bearers (is_admin + a free-text role such as "Loan Chairperson").
 */
export const members = pgTable(
  "members",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 160 }).notNull(),
    nationalId: varchar("national_id", { length: 32 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    email: varchar("email", { length: 190 }),
    passwordHash: text("password_hash").notNull(),
    role: varchar("role", { length: 60 }).notNull().default("Member"),
    isAdmin: boolean("is_admin").notNull().default(false),
    isNative: boolean("is_native").notNull().default(true),
    status: memberStatus("status").notNull().default("active"),
    paid: boolean("paid").notNull().default(false),
    payoutPreference: payoutPreference("payout_preference").notNull().default("mpesa"),
    joinedDate: date("joined_date").notNull().defaultNow(),
    lastLogin: timestamp("last_login", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("members_national_id_key").on(t.nationalId),
    uniqueIndex("members_phone_key").on(t.phone),
    index("members_status_idx").on(t.status),
  ],
);

/**
 * Registrations are paid for before the account exists, so the applicant row
 * lives here until the M-Pesa callback activates it.
 */
export const pendingRegistrations = pgTable(
  "pending_registrations",
  {
    id: serial("id").primaryKey(),
    token: varchar("token", { length: 64 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    nationalId: varchar("national_id", { length: 32 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    checkoutRequestId: varchar("checkout_request_id", { length: 64 }),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("pending_registrations_token_key").on(t.token),
    index("pending_registrations_phone_idx").on(t.phone),
  ],
);

/** Server-side sessions replace PHP's file sessions. */
export const sessions = pgTable(
  "sessions",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    userType: userType("user_type").notNull(),
    userId: integer("user_id").notNull(),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("sessions_user_idx").on(t.userType, t.userId),
    index("sessions_expiry_idx").on(t.expiresAt),
  ],
);

export const passwordResets = pgTable(
  "password_resets",
  {
    id: serial("id").primaryKey(),
    userType: userType("user_type").notNull().default("member"),
    userId: integer("user_id").notNull(),
    phone: varchar("phone", { length: 20 }),
    token: varchar("token", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    used: boolean("used").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("password_resets_token_key").on(t.token)],
);

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: serial("id").primaryKey(),
    userType: userType("user_type").notNull().default("member"),
    identifier: varchar("identifier", { length: 190 }).notNull(),
    succeeded: boolean("succeeded").notNull().default(false),
    ipAddress: varchar("ip_address", { length: 64 }),
    attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("login_attempts_identifier_idx").on(t.identifier, t.attemptedAt)],
);

/** In-app notifications, delivered by email when an address exists. */
export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userType: userType("user_type").notNull().default("member"),
    userId: integer("user_id").notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    message: text("message").notNull(),
    type: varchar("type", { length: 40 }).notNull().default("general"),
    isRead: boolean("is_read").notNull().default(false),
    emailSent: boolean("email_sent").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userType, t.userId, t.isRead)],
);

export const adminLogs = pgTable(
  "admin_logs",
  {
    id: serial("id").primaryKey(),
    memberId: integer("member_id"),
    action: varchar("action", { length: 120 }).notNull(),
    details: text("details"),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("admin_logs_member_idx").on(t.memberId)],
);
