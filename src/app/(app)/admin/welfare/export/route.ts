import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members, welfareRequests } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { WELFARE_LABELS } from "@/lib/services/welfare";
import { csvResponse, datedFilename, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET() {
  await requireAdmin();

  const rows = await db
    .select({ request: welfareRequests, name: members.name, phone: members.phone })
    .from(welfareRequests)
    .leftJoin(members, eq(members.id, welfareRequests.memberId))
    .orderBy(desc(welfareRequests.createdAt));

  const csv = toCsv(
    [
      "Member",
      "Phone",
      "Type",
      "Requested",
      "Approved",
      "Paid",
      "Status",
      "Requested on",
      "Payment date",
      "Payment method",
      "Reference",
    ],
    rows.map(({ request, name, phone }) => [
      name ?? `#${request.memberId}`,
      phone ?? "",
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
  );

  return csvResponse(datedFilename("jeramoyie-welfare"), csv);
}
