"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { announcements } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/services/audit";

export type AnnouncementState = {
  ok?: boolean;
  error?: string;
  field?: "title" | "message" | "form";
} | null;

const PRIORITIES = ["normal", "important", "urgent"] as const;
type Priority = (typeof PRIORITIES)[number];

/**
 * Returns state instead of redirecting so the office keeps the words they
 * typed when something is wrong with the form.
 */
export async function createAnnouncement(
  _prev: AnnouncementState,
  formData: FormData,
): Promise<AnnouncementState> {
  const admin = await requireAdmin();

  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  const message = String(formData.get("message") ?? "").trim();
  const rawPriority = String(formData.get("priority") ?? "normal");

  if (title.length < 3) return { error: "Give the announcement a title of at least 3 characters.", field: "title" };
  if (message.length < 3) return { error: "Write the message members should read.", field: "message" };
  if (message.length > 4000) return { error: "Keep the message under 4,000 characters.", field: "message" };

  try {
    await db.insert(announcements).values({
      adminId: admin.id,
      title,
      message,
      priority: (PRIORITIES.includes(rawPriority as Priority) ? rawPriority : "normal") as Priority,
    });
    await logAdminAction(admin.id, "Announcement posted", title);
  } catch (error) {
    console.error("announcement insert failed", error);
    return { error: "The database refused the announcement. Try again in a moment.", field: "form" };
  }

  revalidatePath("/admin/announcements");
  revalidatePath("/dashboard");
  return { ok: true };
}
