import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { buildTablePdf, tableFilename } from "@/lib/table-pdf";

export const dynamic = "force-dynamic";

/**
 * Every money row in one sheet: savings, shares, welfare and loan repayments.
 * One "Book" column keeps the four apart without needing four documents.
 */
export async function GET() {
  await requireAdmin();

  const rows = await db.execute(sql`
    select 'Savings' as book, ns.transaction_date::text as entry_date, m.name, m.phone,
           ns.transaction_type::text as kind, ns.amount::float8 as amount, ns.description as note, null::text as reference
      from normal_savings ns join members m on m.id = ns.member_id
    union all
    select 'Table banking', tbs.transaction_date::text, m.name, m.phone,
           tbs.transaction_type::text, tbs.amount::float8, tbs.description, null
      from table_banking_shares tbs join members m on m.id = tbs.member_id
    union all
    select 'Welfare', wc.contribution_date::text, m.name, m.phone,
           wc.contribution_type::text, wc.amount::float8, wc.description, null
      from welfare_contributions wc join members m on m.id = wc.member_id
    union all
    select 'Loan repayment', lr.repayment_date::text, m.name, m.phone,
           'repayment'::text, lr.amount::float8, lr.notes, lr.reference_number
      from loan_repayments lr join members m on m.id = lr.member_id
    order by entry_date desc, name asc
  `);

  const list = (rows as unknown as Array<Record<string, unknown>>).map((row) => [
    String(row.book ?? ""),
    row.entry_date ? String(row.entry_date).slice(0, 10) : "",
    String(row.name ?? ""),
    String(row.phone ?? ""),
    String(row.kind ?? ""),
    Number(row.amount ?? 0),
    row.note ? String(row.note) : "",
    row.reference ? String(row.reference) : "",
  ]);

  const pdf = await buildTablePdf({
    title: "Money book",
    subtitle: "Savings, table banking, welfare and loan repayments in one listing.",
    landscape: true,
    columns: [
      { header: "Book", weight: 1.2 },
      { header: "Date", weight: 1 },
      { header: "Member", weight: 2 },
      { header: "Type", weight: 0.9 },
      { header: "Amount (KSh)", weight: 1.2, align: "right", money: true },
      { header: "Note", weight: 2 },
      { header: "Reference", weight: 1 },
    ],
    rows: list,
    footnote: "Newest first. Figures are the rows as recorded, before any rounding at a meeting.",
  });

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${tableFilename("jeramoyie-money-book")}"`,
      "Cache-Control": "no-store",
    },
  });
}
