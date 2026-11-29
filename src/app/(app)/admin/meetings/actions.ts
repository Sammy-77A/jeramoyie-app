"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/services/audit";
import {
  createMeeting,
  saveMinutes,
  setMeetingRoles,
  setMeetingStatus,
  updateMeetingDetails,
  type MeetingKind,
  type MeetingStatus,
} from "@/lib/services/meetings";
import { formToObject } from "@/lib/validation";

const KINDS: MeetingKind[] = ["weekly", "special", "annual_general"];
const STATUSES: MeetingStatus[] = ["scheduled", "ongoing", "completed", "cancelled"];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const kindOf = (value: string | undefined): MeetingKind =>
  KINDS.includes(value as MeetingKind) ? (value as MeetingKind) : "weekly";

const idOf = (value: string | undefined): number | null => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export async function scheduleMeeting(formData: FormData) {
  const admin = await requireAdmin();
  const data = formToObject(formData);

  const date = data.meetingDate;
  if (!ISO_DATE.test(date ?? "")) {
    redirect("/admin/meetings?error=Pick+a+meeting+date");
  }

  const id = await createMeeting({
    meetingDate: date,
    meetingType: kindOf(data.meetingType),
    venue: data.venue,
    agenda: data.agenda,
    createdBy: admin.id,
  });

  await logAdminAction(admin.id, "Meeting scheduled", `${date} · ${kindOf(data.meetingType).replace("_", " ")}`);
  revalidatePath("/admin/meetings");
  redirect(`/admin/meetings/${id}?ok=1`);
}

export async function updateMeeting(formData: FormData) {
  const admin = await requireAdmin();
  const data = formToObject(formData);
  const meetingId = idOf(data.meetingId);
  if (!meetingId) redirect("/admin/meetings?error=Unknown+meeting");

  await updateMeetingDetails({
    meetingId,
    meetingType: kindOf(data.meetingType),
    venue: data.venue,
    agenda: data.agenda,
  });
  await logAdminAction(admin.id, "Meeting details updated", `Meeting #${meetingId}`);
  revalidatePath(`/admin/meetings/${meetingId}`);
  redirect(`/admin/meetings/${meetingId}?ok=details`);
}

export async function writeMinutes(formData: FormData) {
  const admin = await requireAdmin();
  const data = formToObject(formData);
  const meetingId = idOf(data.meetingId);
  const minutes = (data.minutes ?? "").trim();

  if (!meetingId) redirect("/admin/meetings?error=Unknown+meeting");
  if (!minutes) redirect(`/admin/meetings/${meetingId}?error=Minutes+cannot+be+empty`);

  const saved = await saveMinutes({ meetingId, minutes, recorderId: admin.id });
  if (!saved) redirect(`/admin/meetings/${meetingId}?error=Meeting+not+found`);

  await logAdminAction(admin.id, "Minutes recorded", `Meeting #${meetingId} · ${minutes.length} characters`);
  revalidatePath(`/admin/meetings/${meetingId}`);
  redirect(`/admin/meetings/${meetingId}?ok=minutes`);
}

export async function changeMeetingStatus(formData: FormData) {
  const admin = await requireAdmin();
  const data = formToObject(formData);
  const meetingId = idOf(data.meetingId);
  const status = data.status as MeetingStatus;

  if (!meetingId) redirect("/admin/meetings?error=Unknown+meeting");
  if (!STATUSES.includes(status)) redirect(`/admin/meetings/${meetingId}?error=Unknown+status`);

  await setMeetingStatus(meetingId, status);
  await logAdminAction(admin.id, "Meeting status changed", `Meeting #${meetingId} → ${status}`);
  revalidatePath(`/admin/meetings/${meetingId}`);
  revalidatePath("/admin/meetings");
  redirect(`/admin/meetings/${meetingId}?ok=status`);
}

export async function assignMeetingRoles(formData: FormData) {
  const admin = await requireAdmin();
  const data = formToObject(formData);
  const meetingId = idOf(data.meetingId);
  if (!meetingId) redirect("/admin/meetings?error=Unknown+meeting");

  await setMeetingRoles({
    meetingId,
    chairpersonId: idOf(data.chairpersonId),
    secretaryId: idOf(data.secretaryId),
  });
  await logAdminAction(admin.id, "Meeting roles assigned", `Meeting #${meetingId}`);
  revalidatePath(`/admin/meetings/${meetingId}`);
  redirect(`/admin/meetings/${meetingId}?ok=roles`);
}
