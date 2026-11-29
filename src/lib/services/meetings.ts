import "server-only";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { attendance, meetingMinutes, meetings, members } from "@/db/schema";

export type MeetingStatus = "scheduled" | "ongoing" | "completed" | "cancelled";
export type MeetingKind = "weekly" | "special" | "annual_general";

export const MEETING_TYPE_LABELS: Record<MeetingKind, string> = {
  weekly: "Weekly",
  special: "Special",
  annual_general: "Annual general",
};

export async function createMeeting(input: {
  meetingDate: string;
  meetingType?: "weekly" | "special" | "annual_general";
  venue?: string;
  agenda?: string;
  createdBy: number;
}) {
  const [row] = await db
    .insert(meetings)
    .values({
      meetingDate: input.meetingDate,
      meetingType: input.meetingType ?? "weekly",
      venue: input.venue?.trim() || null,
      agenda: input.agenda?.trim() || null,
      createdBy: input.createdBy,
      status: "scheduled",
    })
    .returning({ id: meetings.id });
  return row.id;
}

export async function listMeetings(limit = 30) {
  return db.select().from(meetings).orderBy(desc(meetings.meetingDate)).limit(limit);
}

const chair = alias(members, "chair");
const secretary = alias(members, "secretary");

/**
 * One meeting with the names of the people who ran it. Minutes live on the
 * meeting row; `meeting_minutes` keeps each save as a revision.
 */
export async function getMeeting(id: number) {
  const rows = await db
    .select({
      id: meetings.id,
      meetingDate: meetings.meetingDate,
      meetingType: meetings.meetingType,
      venue: meetings.venue,
      agenda: meetings.agenda,
      minutes: meetings.minutes,
      status: meetings.status,
      chairpersonId: meetings.chairpersonId,
      secretaryId: meetings.secretaryId,
      createdBy: meetings.createdBy,
      createdAt: meetings.createdAt,
      chairpersonName: chair.name,
      secretaryName: secretary.name,
    })
    .from(meetings)
    .leftJoin(chair, eq(chair.id, meetings.chairpersonId))
    .leftJoin(secretary, eq(secretary.id, meetings.secretaryId))
    .where(eq(meetings.id, id))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Meeting list with register counts. The join accepts rows linked by
 * `meetingId` and rows recorded against the date only, because the register
 * page allows both.
 */
export async function listMeetingsWithRegister(limit = 40) {
  return db
    .select({
      id: meetings.id,
      meetingDate: meetings.meetingDate,
      meetingType: meetings.meetingType,
      venue: meetings.venue,
      status: meetings.status,
      hasMinutes: sql<boolean>`${meetings.minutes} is not null`,
      registered: sql<number>`count(${attendance.id})::int`,
      attended: sql<number>`coalesce(sum(case when ${attendance.status} in ('present','late') then 1 else 0 end), 0)::int`,
    })
    .from(meetings)
    .leftJoin(
      attendance,
      or(eq(attendance.meetingId, meetings.id), eq(attendance.meetingDate, meetings.meetingDate)),
    )
    .groupBy(meetings.id)
    .orderBy(desc(meetings.meetingDate))
    .limit(limit);
}

/** Office bearers, for the chairperson/secretary pickers. */
export async function officeBearers() {
  return db
    .select({ id: members.id, name: members.name, role: members.role })
    .from(members)
    .where(and(eq(members.isAdmin, true), eq(members.status, "active")))
    .orderBy(members.name);
}

/**
 * Saves the minutes and appends the same text as a revision, so an edited
 * minute can be traced. Returns false when the meeting is gone.
 */
export async function saveMinutes(input: {
  meetingId: number;
  minutes: string;
  recorderId: number;
}): Promise<boolean> {
  const text = input.minutes.trim();
  if (!text) return false;

  return db.transaction(async (tx) => {
    const rows = await tx
      .select({ meetingDate: meetings.meetingDate })
      .from(meetings)
      .where(eq(meetings.id, input.meetingId))
      .limit(1);
    if (!rows[0]) return false;

    await tx.update(meetings).set({ minutes: text }).where(eq(meetings.id, input.meetingId));
    await tx.insert(meetingMinutes).values({
      meetingId: input.meetingId,
      meetingDate: rows[0].meetingDate,
      recorderId: input.recorderId,
      minutesText: text,
    });
    return true;
  });
}

export async function minutesRevisions(meetingId: number) {
  return db
    .select({
      id: meetingMinutes.id,
      minutesText: meetingMinutes.minutesText,
      createdAt: meetingMinutes.createdAt,
      recorderName: members.name,
    })
    .from(meetingMinutes)
    .leftJoin(members, eq(members.id, meetingMinutes.recorderId))
    .where(eq(meetingMinutes.meetingId, meetingId))
    .orderBy(desc(meetingMinutes.createdAt));
}

export async function updateMeetingDetails(input: {
  meetingId: number;
  meetingType: MeetingKind;
  venue?: string;
  agenda?: string;
}): Promise<void> {
  await db
    .update(meetings)
    .set({
      meetingType: input.meetingType,
      venue: input.venue?.trim() || null,
      agenda: input.agenda?.trim() || null,
    })
    .where(eq(meetings.id, input.meetingId));
}

export async function setMeetingStatus(meetingId: number, status: MeetingStatus): Promise<void> {
  await db.update(meetings).set({ status }).where(eq(meetings.id, meetingId));
}

export async function setMeetingRoles(input: {
  meetingId: number;
  chairpersonId?: number | null;
  secretaryId?: number | null;
}): Promise<void> {
  await db
    .update(meetings)
    .set({
      chairpersonId: input.chairpersonId ?? null,
      secretaryId: input.secretaryId ?? null,
    })
    .where(eq(meetings.id, input.meetingId));
}

/** Present/late/absent/excused counts for one meeting date. */
export function registerTotals(rows: Array<{ status: string }>) {
  return {
    present: rows.filter((r) => r.status === "present").length,
    late: rows.filter((r) => r.status === "late").length,
    excused: rows.filter((r) => r.status === "excused").length,
    absent: rows.filter((r) => r.status === "absent").length,
    total: rows.length,
  };
}

/** Register for a date: one row per member per date, upserted. */
export async function recordAttendance(input: {
  meetingDate: string;
  meetingId?: number | null;
  entries: Array<{
    memberId: number;
    status: "present" | "absent" | "excused" | "late";
    apologyText?: string;
  }>;
  recordedBy: number;
}) {
  for (const entry of input.entries) {
    await db
      .insert(attendance)
      .values({
        meetingId: input.meetingId ?? null,
        memberId: entry.memberId,
        meetingDate: input.meetingDate,
        status: entry.status,
        apologyText: entry.apologyText?.trim() || null,
        recordedBy: input.recordedBy,
      })
      .onConflictDoUpdate({
        target: [attendance.memberId, attendance.meetingDate],
        set: {
          status: entry.status,
          apologyText: entry.apologyText?.trim() || null,
          recordedBy: input.recordedBy,
          recordedAt: new Date(),
        },
      });
  }
}

export async function attendanceForDate(meetingDate: string) {
  return db
    .select({
      memberId: attendance.memberId,
      status: attendance.status,
      apologyText: attendance.apologyText,
      name: members.name,
      phone: members.phone,
    })
    .from(attendance)
    .leftJoin(members, eq(members.id, attendance.memberId))
    .where(eq(attendance.meetingDate, meetingDate));
}

export async function attendanceTotals(memberId: number) {
  const rows = await db
    .select({
      // coalesce matters: SUM over zero rows is NULL, which used to print "null".
      present: sql<number>`coalesce(sum(case when ${attendance.status} = 'present' then 1 else 0 end), 0)::int`,
      late: sql<number>`coalesce(sum(case when ${attendance.status} = 'late' then 1 else 0 end), 0)::int`,
      absent: sql<number>`coalesce(sum(case when ${attendance.status} = 'absent' then 1 else 0 end), 0)::int`,
      excused: sql<number>`coalesce(sum(case when ${attendance.status} = 'excused' then 1 else 0 end), 0)::int`,
    })
    .from(attendance)
    .where(eq(attendance.memberId, memberId));
  const totals = rows[0];
  return {
    present: Number(totals?.present ?? 0),
    late: Number(totals?.late ?? 0),
    absent: Number(totals?.absent ?? 0),
    excused: Number(totals?.excused ?? 0),
  };
}

export async function lastMeetingDate(): Promise<string | null> {
  const rows = await db
    .select({ meetingDate: attendance.meetingDate })
    .from(attendance)
    .orderBy(desc(attendance.meetingDate))
    .limit(1);
  return rows[0]?.meetingDate ?? null;
}

export async function activeMembers() {
  return db
    .select({ id: members.id, name: members.name, phone: members.phone })
    .from(members)
    .where(and(eq(members.status, "active")))
    .orderBy(members.name);
}
