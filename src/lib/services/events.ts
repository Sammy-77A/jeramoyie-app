import "server-only";
import { and, asc, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { db } from "@/db";
import { events, meetings } from "@/db/schema";

/** Dates are calendar days, so compare them as YYYY-MM-DD strings. */
export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Everything from today onwards, soonest first. */
export async function upcomingEvents(limit = 60) {
  return db
    .select()
    .from(events)
    .where(gte(events.eventDate, today()))
    .orderBy(asc(events.eventDate))
    .limit(limit);
}

/** The archive, newest first, so the admin list can show what already happened. */
export async function pastEvents(limit = 20) {
  return db
    .select()
    .from(events)
    .where(lt(events.eventDate, today()))
    .orderBy(desc(events.eventDate))
    .limit(limit);
}

export async function createEvent(input: {
  title: string;
  description?: string;
  eventDate: string;
  location?: string;
}): Promise<number> {
  const [row] = await db
    .insert(events)
    .values({
      title: input.title.trim(),
      description: input.description?.trim() || null,
      eventDate: input.eventDate,
      location: input.location?.trim() || null,
    })
    .returning({ id: events.id });
  return row.id;
}

export async function deleteEvent(id: number): Promise<boolean> {
  const removed = await db.delete(events).where(eq(events.id, id)).returning({ id: events.id });
  return removed.length > 0;
}

/**
 * The events page also answers "when do we next meet?", which the group asks
 * far more often than it asks about workshops. Only open meetings are shown.
 */
export async function upcomingMeetings(limit = 6) {
  return db
    .select({
      id: meetings.id,
      meetingDate: meetings.meetingDate,
      meetingType: meetings.meetingType,
      venue: meetings.venue,
      agenda: meetings.agenda,
      status: meetings.status,
    })
    .from(meetings)
    .where(and(gte(meetings.meetingDate, today()), inArray(meetings.status, ["scheduled", "ongoing"])))
    .orderBy(asc(meetings.meetingDate))
    .limit(limit);
}
