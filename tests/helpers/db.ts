import { eq } from "drizzle-orm";
import { db, sql } from "@/db";
import { loans, members } from "@/db/schema";

/** TRUNCATE ... CASCADE reaches every table that references members. */
export async function resetDb(): Promise<void> {
  await sql.unsafe("truncate table members cascade");
}

let seq = 0;

export async function makeMember(overrides: Partial<typeof members.$inferInsert> = {}) {
  seq += 1;
  const [row] = await db
    .insert(members)
    .values({
      name: `Test Member ${seq}`,
      nationalId: String(100000000 + seq),
      phone: `2547${String(seq).padStart(8, "0")}`,
      passwordHash: "not-a-real-hash",
      role: "Member",
      isAdmin: false,
      isNative: true,
      paid: true,
      status: "active",
      ...overrides,
    })
    .returning();
  return row;
}

export async function makeLoan(memberId: number, amount = 1000) {
  const [row] = await db
    .insert(loans)
    .values({
      memberId,
      type: "normal",
      amount: amount.toFixed(2),
      balance: amount.toFixed(2),
      amountRepaid: "0.00",
      status: "pending",
    })
    .returning();
  return row;
}

export async function loanStatus(id: number) {
  const [row] = await db.select({ status: loans.status }).from(loans).where(eq(loans.id, id)).limit(1);
  return row?.status;
}
