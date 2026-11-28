"use server";

import { revalidatePath } from "next/cache";
import { requirePaidMember } from "@/lib/auth";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/services/notifications";

export async function markReadAction(formData: FormData) {
  const member = await requirePaidMember();
  const id = Number(formData.get("id"));
  if (Number.isFinite(id)) await markNotificationRead(member.id, id);
  revalidatePath("/notifications");
}

export async function markAllReadAction() {
  const member = await requirePaidMember();
  await markAllNotificationsRead(member.id);
  revalidatePath("/notifications");
}
