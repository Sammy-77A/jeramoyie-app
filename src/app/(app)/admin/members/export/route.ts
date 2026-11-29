import { desc } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getAllSummaries } from "@/lib/finance-summary";
import { csvResponse, datedFilename, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

/** The register as the office would keep it in a spreadsheet. */
export async function GET() {
  await requireAdmin();

  const rows = await db.select().from(members).orderBy(desc(members.createdAt));
  const summaries = new Map((await getAllSummaries()).map((s) => [s.memberId, s]));

  const csv = toCsv(
    [
      "Name",
      "Phone",
      "National ID",
      "Role",
      "Joined",
      "Paid up",
      "Status",
      "Email",
      "Normal savings",
      "Table banking",
      "Loans outstanding",
    ],
    rows.map((m) => {
      const s = summaries.get(m.id);
      return [
        m.name,
        m.phone,
        m.nationalId,
        m.role,
        m.joinedDate,
        m.paid ? "Yes" : "No",
        m.status,
        m.email ?? "",
        s?.normalSavingsBalance ?? 0,
        s?.tableBankingBalance ?? 0,
        s?.totalLoanOutstanding ?? 0,
      ];
    }),
  );

  return csvResponse(datedFilename("jeramoyie-members"), csv);
}
