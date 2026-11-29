import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { loans, members } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { LOAN_LABELS, type LoanType } from "@/lib/services/loans";
import { csvResponse, datedFilename, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

/** The whole loan book, one row per application. */
export async function GET() {
  await requireAdmin();

  const rows = await db
    .select({ loan: loans, name: members.name, phone: members.phone })
    .from(loans)
    .leftJoin(members, eq(members.id, loans.memberId))
    .orderBy(desc(loans.requestedAt));

  const csv = toCsv(
    [
      "Member",
      "Phone",
      "Book",
      "Amount",
      "Repaid",
      "Balance",
      "Status",
      "Requested",
      "Approved",
      "Disbursed",
      "Due on",
      "Purpose",
    ],
    rows.map(({ loan, name, phone }) => [
      name ?? `#${loan.memberId}`,
      phone ?? "",
      LOAN_LABELS[loan.type as LoanType] ?? loan.type,
      Number(loan.amount),
      Number(loan.amountRepaid),
      Number(loan.balance),
      loan.status,
      loan.requestedAt ? new Date(loan.requestedAt).toISOString().slice(0, 10) : "",
      loan.approvalDate ? new Date(loan.approvalDate).toISOString().slice(0, 10) : "",
      loan.disbursedOn ?? "",
      loan.dueOn ?? "",
      loan.purpose ?? "",
    ]),
  );

  return csvResponse(datedFilename("jeramoyie-loans"), csv);
}
