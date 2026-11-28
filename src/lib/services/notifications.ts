import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";

type NotificationRow = typeof notifications.$inferSelect;

/** Newest first; unread rows first when the caller asks for them. */
export async function notificationsFor(memberId: number, limit = 60): Promise<NotificationRow[]> {
  return db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userType, "member"), eq(notifications.userId, memberId)))
    .orderBy(desc(notifications.isRead), desc(notifications.createdAt))
    .limit(limit);
}

export async function unreadNotificationCount(memberId: number): Promise<number> {
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.userType, "member"),
        eq(notifications.userId, memberId),
        eq(notifications.isRead, false),
      ),
    );
  return rows.length;
}

/** Scoped by member so one person can never mark another person's row. */
export async function markNotificationRead(memberId: number, id: number): Promise<boolean> {
  const updated = await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(
        eq(notifications.id, id),
        eq(notifications.userType, "member"),
        eq(notifications.userId, memberId),
        eq(notifications.isRead, false),
      ),
    )
    .returning({ id: notifications.id });
  return updated.length > 0;
}

export async function markAllNotificationsRead(memberId: number): Promise<number> {
  const updated = await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(
        eq(notifications.userType, "member"),
        eq(notifications.userId, memberId),
        eq(notifications.isRead, false),
      ),
    )
    .returning({ id: notifications.id });
  return updated.length;
}
