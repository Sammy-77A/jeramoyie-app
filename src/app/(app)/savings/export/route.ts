import { requirePaidMember } from "@/lib/auth";
import { recentSavings, recentShares, memberWeekly } from "@/lib/services/ledger";
import { csvResponse, datedFilename, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

/** A member's own rows, for anyone who keeps their own spreadsheet. */
export async function GET() {
  const member = await requirePaidMember();

  const [savings, shares, weekly] = await Promise.all([
    recentSavings(member.id, 500),
    recentShares(member.id, 500),
    memberWeekly(member.id),
  ]);

  const rows: Array<Array<string | number>> = [];
  for (const row of savings) {
    rows.push([
      "Savings",
      String(row.transactionDate).slice(0, 10),
      row.transactionType,
      Number(row.amount),
      Number(row.balanceAfter ?? 0),
      row.description ?? "",
    ]);
  }
  for (const row of shares) {
    rows.push([
      "Table banking",
      String(row.transactionDate).slice(0, 10),
      row.transactionType,
      Number(row.amount),
      Number(row.balanceAfter ?? 0),
      row.description ?? "",
    ]);
  }
  for (const row of weekly) {
    rows.push([
      "Weekly",
      `${row.year}-W${String(row.weekNumber).padStart(2, "0")}`,
      row.status,
      Number(row.amount),
      "",
      "",
    ]);
  }

  rows.sort((a, b) => String(b[1]).localeCompare(String(a[1])));

  const csv = toCsv(["Book", "Date", "Type", "Amount", "Balance after", "Note"], rows);
  const slug = member.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return csvResponse(datedFilename(`jeramoyie-${slug}-activity`), csv);
}
