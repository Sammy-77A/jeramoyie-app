import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { welfareContributions, welfareRequests } from "@/db/schema";
import { decimal } from "@/lib/money";

export const WELFARE_LABELS: Record<string, string> = {
  death_member: "Bereavement — member",
  death_parent: "Bereavement — parent",
  death_child: "Bereavement — child",
  emergency: "Emergency",
  other: "Other",
};

export async function createWelfareRequest(input: {
  memberId: number;
  type: "death_member" | "death_parent" | "death_child" | "emergency" | "other";
  amount: number;
  description?: string;
}) {
  if (input.amount <= 0) throw new Error("Enter the amount you are requesting");
  const [row] = await db
    .insert(welfareRequests)
    .values({
      memberId: input.memberId,
      requestType: input.type,
      amountRequested: decimal(input.amount),
      description: input.description?.trim() || null,
      status: "pending",
    })
    .returning({ id: welfareRequests.id });
  return row.id;
}

export async function decideWelfareRequest(input: {
  id: number;
  adminId: number;
  approve: boolean;
  amountApproved?: number;
  reason?: string;
}) {
  const rows = await db.select().from(welfareRequests).where(eq(welfareRequests.id, input.id)).limit(1);
  const request = rows[0];
  if (!request) throw new Error("Request not found");
  if (request.status !== "pending") throw new Error(`This request is already ${request.status}`);

  if (!input.approve) {
    await db
      .update(welfareRequests)
      .set({
        status: "rejected",
        approvedBy: input.adminId,
        approvalDate: new Date(),
        rejectionReason: input.reason?.trim() || "Rejected",
      })
      .where(eq(welfareRequests.id, input.id));
    return;
  }

  const amount = input.amountApproved ?? Number(request.amountRequested);
  if (amount <= 0 || amount > Number(request.amountRequested)) {
    throw new Error("Approved amount must be between 1 and the requested amount");
  }

  await db
    .update(welfareRequests)
    .set({
      status: "approved",
      approvedBy: input.adminId,
      approvalDate: new Date(),
      amountApproved: decimal(amount),
    })
    .where(eq(welfareRequests.id, input.id));
}

export async function markWelfarePaid(input: {
  id: number;
  adminId: number;
  method: string;
  reference?: string;
}) {
  const rows = await db.select().from(welfareRequests).where(eq(welfareRequests.id, input.id)).limit(1);
  const request = rows[0];
  if (!request) throw new Error("Request not found");
  if (request.status !== "approved") throw new Error("Only approved requests can be paid");

  await db
    .update(welfareRequests)
    .set({
      status: "paid",
      amountPaid: request.amountApproved ?? request.amountRequested,
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMethod: input.method,
      paymentReference: input.reference ?? null,
    })
    .where(eq(welfareRequests.id, input.id));
}

export async function welfareBalance(memberId: number): Promise<number> {
  const rows = await db
    .select({ balance: sql<string>`coalesce(sum(${welfareContributions.amount}), 0)` })
    .from(welfareContributions)
    .where(eq(welfareContributions.memberId, memberId));
  return Number(rows[0]?.balance ?? 0);
}

export async function welfareRequestsForMember(memberId: number) {
  return db
    .select()
    .from(welfareRequests)
    .where(eq(welfareRequests.memberId, memberId))
    .orderBy(desc(welfareRequests.createdAt));
}

export async function pendingWelfareRequests() {
  return db
    .select()
    .from(welfareRequests)
    .where(and(eq(welfareRequests.status, "pending")))
    .orderBy(welfareRequests.createdAt);
}
