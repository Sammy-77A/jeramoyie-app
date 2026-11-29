"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/services/audit";
import { createEvent, deleteEvent } from "@/lib/services/events";
import { isIsoDay } from "@/lib/dates";
import { formToObject } from "@/lib/validation";

const MAX_TITLE = 200;
const MAX_LOCATION = 160;
const MAX_TEXT = 4000;

export async function addEvent(formData: FormData) {
  const admin = await requireAdmin();
  const data = formToObject(formData);

  const title = (data.title ?? "").trim();
  const eventDate = data.eventDate;
  const description = (data.description ?? "").trim();
  const location = (data.location ?? "").trim();

  if (title.length < 3) redirect("/admin/events?error=Give+the+event+a+title");
  if (title.length > MAX_TITLE) redirect("/admin/events?error=That+title+is+too+long");
  if (!isIsoDay(eventDate)) redirect("/admin/events?error=Pick+a+valid+date");
  if (description.length > MAX_TEXT) redirect("/admin/events?error=That+description+is+too+long");

  const id = await createEvent({
    title,
    description: description || undefined,
    eventDate,
    location: location ? location.slice(0, MAX_LOCATION) : undefined,
  });

  await logAdminAction(admin.id, "Event published", `${title} · ${eventDate}`);
  revalidatePath("/admin/events");
  revalidatePath("/events");
  redirect(`/admin/events?ok=${id}`);
}

export async function removeEvent(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formToObject(formData).eventId);
  if (!Number.isInteger(id) || id <= 0) redirect("/admin/events?error=Unknown+event");

  const removed = await deleteEvent(id);
  if (!removed) redirect("/admin/events?error=That+event+is+already+gone");

  await logAdminAction(admin.id, "Event removed", `Event #${id}`);
  revalidatePath("/admin/events");
  revalidatePath("/events");
  redirect("/admin/events?ok=removed");
}
