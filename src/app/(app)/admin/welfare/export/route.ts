import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members, welfareRequests } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { WELFARE_LABELS } from "@/lib/services/welfare";
import { buildTablePdf, tableFilename } from "@/lib/table-pdf";

export const dynamic = "force-dynamic";

export async function GET() {
  await requireAdmin();

  const rows = await db
    .select({ request: welfareRequests, name: members.name, phone: members.phone })
    .from(welfareRequests)
    .leftJoin(members, eq(members.id, welfareRequests.memberId))
    .orderBy(desc(welfareRequests.createdAt));

  const pdf = await buildTablePdf({
    title: "Welfare claims",
    subtitle: "What was asked for, what was approved, and how it was paid.",
    landscape: true,
    columns: [
      { header: "Member", weight: 2 },
      { header: "Type", weight: 1.1 },
      { header: "Requested (KSh)", weight: 1.2, align: "right", money: true },
      { header: "Approved (KSh)", weight: 1.2, align: "right", money: true },
      { header: "Paid (KSh)", weight: 1.1, align: "right", money: true },
      { header: "Status", weight: 0.9 },
      { header: "Raised", weight: 1 },
      { header: "Paid on", weight: 1 },
      { header: "Method", weight: 0.8 },
      { header: "Reference", weight: 1.1 },
    ],
    rows: rows.map(({ request, name, phone }) => [
      name ? `${name} (${phone})` : `#${request.memberId}`,
      WELFARE_LABELS[request.requestType] ?? request.requestType,
      Number(request.amountRequested),
      request.amountApproved ? Number(request.amountApproved) : "",
      request.amountPaid ? Number(request.amountPaid) : "",
      request.status,
      new Date(request.createdAt).toISOString().slice(0, 10),
      request.paymentDate ?? "",
      request.paymentMethod ?? "",
      request.paymentReference ?? "",
    ]),
    footnote: "Welfare is paid out at the meeting or by M-Pesa; the reference is the code the office recorded.",
  });

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${tableFilename("jeramoyie-welfare")}"`,
      "Cache-Control": "no-store",
    },
  });
}
