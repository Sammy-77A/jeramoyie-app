import "server-only";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { communityCustomers, members } from "@/db/schema";
import { getSession } from "@/lib/session";

export type Member = typeof members.$inferSelect;
export type Customer = typeof communityCustomers.$inferSelect;

/** Office-bearer roles that may act in the admin console. */
export const ADMIN_ROLES = [
  "Chairperson",
  "Loan Chairperson",
  "Secretary",
  "Treasurer",
  "Organizer",
] as const;

export async function getCurrentMember(): Promise<Member | null> {
  const session = await getSession();
  if (!session || session.userType !== "member") return null;

  const rows = await db.select().from(members).where(eq(members.id, session.userId)).limit(1);
  const member = rows[0];
  if (!member || member.status === "suspended") return null;
  return member;
}

export async function getCurrentCustomer(): Promise<Customer | null> {
  const session = await getSession();
  if (!session || session.userType !== "customer") return null;

  const rows = await db
    .select()
    .from(communityCustomers)
    .where(eq(communityCustomers.id, session.userId))
    .limit(1);
  const customer = rows[0];
  if (!customer || customer.status === "suspended") return null;
  return customer;
}

/** Members must be paid-up before touching savings, loans or welfare. */
export async function requireMember(): Promise<Member> {
  const member = await getCurrentMember();
  if (!member) redirect("/login");
  return member;
}

export async function requirePaidMember(): Promise<Member> {
  const member = await requireMember();
  if (!member.paid) redirect("/pending");
  return member;
}

export async function requireAdmin(): Promise<Member> {
  const member = await requireMember();
  if (!member.isAdmin) redirect("/dashboard");
  return member;
}

export async function requireCustomer(): Promise<Customer> {
  const customer = await getCurrentCustomer();
  if (!customer) redirect("/community/login");
  return customer;
}

export function isLoanChairperson(member: Pick<Member, "role" | "isAdmin">): boolean {
  return member.isAdmin && member.role === "Loan Chairperson";
}
