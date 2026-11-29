import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { loans, members } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { LOAN_LABELS, type LoanType } from "@/lib/services/loans";
import { buildTablePdf, tableFilename } from "@/lib/table-pdf";

export const dynamic = "force-dynamic";

/** The whole loan book, one row per application. */
export async function GET() {
  await requireAdmin();

  const rows = await db
    .select({ loan: loans, name: members.name, phone: members.phone })
    .from(loans)
    .leftJoin(members, eq(members.id, loans.memberId))
    .orderBy(desc(loans.requestedAt));

  const pdf = await buildTablePdf({
    title: "Loan book",
    subtitle: "Every application, whatever the book, with what has been repaid.",
    landscape: true,
    columns: [
      { header: "Member", weight: 2 },
      { header: "Book", weight: 1.2 },
      { header: "Amount (KSh)", weight: 1.3, align: "right", money: true },
      { header: "Repaid (KSh)", weight: 1.2, align: "right", money: true },
      { header: "Balance (KSh)", weight: 1.2, align: "right", money: true },
      { header: "Status", weight: 0.9 },
      { header: "Applied", weight: 1 },
      { header: "Disbursed", weight: 1 },
      { header: "Due on", weight: 1 },
    ],
    rows: rows.map(({ loan, name, phone }) => [
      name ? `${name} (${phone})` : `#${loan.memberId}`,
      LOAN_LABELS[loan.type as LoanType] ?? loan.type,
      Number(loan.amount),
      Number(loan.amountRepaid),
      Number(loan.balance),
      loan.status,
      loan.requestedAt ? new Date(loan.requestedAt).toISOString().slice(0, 10) : "",
      loan.disbursedOn ?? "",
      loan.dueOn ?? "",
    ]),
    footnote: "Balances move as repayments are recorded. A penalty applies to normal loans unpaid after three months.",
  });

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${tableFilename("jeramoyie-loans")}"`,
      "Cache-Control": "no-store",
    },
  });
}
