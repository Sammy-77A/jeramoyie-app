import { desc } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getAllSummaries } from "@/lib/finance-summary";
import { buildTablePdf, tableFilename } from "@/lib/table-pdf";

export const dynamic = "force-dynamic";

/** The register as a printable sheet. */
export async function GET() {
  await requireAdmin();

  const rows = await db.select().from(members).orderBy(desc(members.createdAt));
  const summaries = new Map((await getAllSummaries()).map((s) => [s.memberId, s]));

  const pdf = await buildTablePdf({
    title: "Member register",
    subtitle: "Everyone on the books, with the balances behind each account.",
    landscape: true,
    columns: [
      { header: "Member", weight: 2.1 },
      { header: "Phone", weight: 1.3 },
      { header: "National ID", weight: 1.1 },
      { header: "Role", weight: 1.4 },
      { header: "Joined", weight: 1 },
      { header: "Paid", weight: 0.7 },
      { header: "Status", weight: 0.9 },
      { header: "Savings (KSh)", weight: 1.3, align: "right", money: true },
      { header: "Shares (KSh)", weight: 1.2, align: "right", money: true },
      { header: "Loans (KSh)", weight: 1.2, align: "right", money: true },
    ],
    rows: rows.map((m) => {
      const s = summaries.get(m.id);
      return [
        m.name,
        m.phone,
        m.nationalId,
        m.role,
        m.joinedDate,
        m.paid ? "Yes" : "No",
        m.status,
        s?.normalSavingsBalance ?? 0,
        s?.tableBankingBalance ?? 0,
        s?.totalLoanOutstanding ?? 0,
      ];
    }),
    footnote:
      "Balances are as held by the office at the time of printing. Paid means the registration fee is recorded.",
  });

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${tableFilename("jeramoyie-members")}"`,
      "Cache-Control": "no-store",
    },
  });
}
