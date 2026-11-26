import {
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  time,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { members } from "./identity";
import { announcementPriority, attendanceStatus, meetingStatus, meetingType } from "./enums";

export const meetings = pgTable(
  "meetings",
  {
    id: serial("id").primaryKey(),
    meetingDate: date("meeting_date").notNull(),
    meetingType: meetingType("meeting_type").notNull().default("weekly"),
    venue: varchar("venue", { length: 160 }),
    agenda: text("agenda"),
    minutes: text("minutes"),
    chairpersonId: integer("chairperson_id").references(() => members.id, { onDelete: "set null" }),
    secretaryId: integer("secretary_id").references(() => members.id, { onDelete: "set null" }),
    status: meetingStatus("status").notNull().default("scheduled"),
    createdBy: integer("created_by").references(() => members.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("meetings_date_idx").on(t.meetingDate)],
);

/**
 * Attendance covers both the legacy date-only `attendance` table and
 * `meeting_attendance`: meetingId is optional, so a register can be recorded
 * for a date without a formal meeting row.
 */
export const attendance = pgTable(
  "attendance",
  {
    id: serial("id").primaryKey(),
    meetingId: integer("meeting_id").references(() => meetings.id, { onDelete: "cascade" }),
    memberId: integer("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
    meetingDate: date("meeting_date").notNull(),
    status: attendanceStatus("status").notNull(),
    arrivalTime: time("arrival_time"),
    apologyText: text("apology_text"),
    notes: text("notes"),
    recordedBy: integer("recorded_by").references(() => members.id, { onDelete: "set null" }),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("attendance_member_date_key").on(t.memberId, t.meetingDate),
    index("attendance_meeting_idx").on(t.meetingId),
  ],
);

/** Legacy free-standing minutes rows; meetings.minutes is the primary store. */
export const meetingMinutes = pgTable("meeting_minutes", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").references(() => meetings.id, { onDelete: "cascade" }),
  meetingDate: date("meeting_date").notNull(),
  recorderId: integer("recorder_id").references(() => members.id, { onDelete: "set null" }),
  minutesText: text("minutes_text").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const announcements = pgTable(
  "announcements",
  {
    id: serial("id").primaryKey(),
    adminId: integer("admin_id").references(() => members.id, { onDelete: "set null" }),
    title: varchar("title", { length: 200 }).notNull(),
    message: text("message").notNull(),
    priority: announcementPriority("priority").notNull().default("normal"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("announcements_created_idx").on(t.createdAt)],
);

/** Public events shown on /events. */
export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  eventDate: date("event_date").notNull(),
  location: varchar("location", { length: 160 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
