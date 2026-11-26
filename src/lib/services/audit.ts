import "server-only";
import { headers } from "next/headers";
import { db } from "@/db";
import { adminLogs } from "@/db/schema";

/** Every office-bearer action that moves money or changes a member is logged. */
export async function logAdminAction(
  memberId: number,
  action: string,
  details?: string,
): Promise<void> {
  const h = await headers();
  await db.insert(adminLogs).values({
    memberId,
    action,
    details: details ?? null,
    ipAddress: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent"),
  });
}
