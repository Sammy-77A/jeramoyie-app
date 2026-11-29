import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { attendance, meetings, members } from "@/db/schema";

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
