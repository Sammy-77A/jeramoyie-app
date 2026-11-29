import { requirePaidMember } from "@/lib/auth";
import { memberWeekly, recentSavings, recentShares } from "@/lib/services/ledger";
import { buildTablePdf, tableFilename } from "@/lib/table-pdf";

export const dynamic = "force-dynamic";

/** A member's own rows on paper, for anyone who keeps a record at home. */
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

  const pdf = await buildTablePdf({
    title: `Activity — ${member.name}`,
    subtitle: `${member.phone} · savings, shares and weekly contributions`,
    columns: [
      { header: "Book", weight: 1.2 },
      { header: "Date", weight: 1 },
      { header: "Type", weight: 1 },
      { header: "Amount (KSh)", weight: 1.2, align: "right", money: true },
      { header: "Balance after (KSh)", weight: 1.4, align: "right", money: true },
      { header: "Note", weight: 2.2 },
    ],
    rows,
    footnote: "Newest first. Ask an office bearer to correct anything that looks wrong.",
  });

  const slug = member.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${tableFilename(`jeramoyie-${slug}-activity`)}"`,
      "Cache-Control": "no-store",
    },
  });
}
