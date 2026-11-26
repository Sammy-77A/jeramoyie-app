import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members, welfareRequests } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { decideWelfareRequest, markWelfarePaid, WELFARE_LABELS } from "@/lib/services/welfare";
import { sendWelfarePayout } from "@/lib/services/payouts";
import { logAdminAction } from "@/lib/services/audit";
import { notify } from "@/lib/notify";
import { formatKes } from "@/lib/money";
import { Card, Empty, PageHeader, Status, Table, buttonClass } from "@/components/ui";

export const metadata = { title: "Welfare approvals" };

async function act(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const action = String(formData.get("action"));

  const rows = await db.select().from(welfareRequests).where(eq(welfareRequests.id, id)).limit(1);
  const request = rows[0];
  if (!request) redirect("/admin/welfare?error=Request not found");

  if (action === "approve" || action === "reject") {
    await decideWelfareRequest({
      id,
      adminId: admin.id,
      approve: action === "approve",
      amountApproved: formData.get("amountApproved") ? Number(formData.get("amountApproved")) : undefined,
      reason: String(formData.get("reason") ?? ""),
    });
    await logAdminAction(admin.id, `Welfare ${action}`, `request=${id}`);
    const [member] = await db.select().from(members).where(eq(members.id, request.memberId)).limit(1);
    if (member) {
      await notify(
        { userType: "member", userId: member.id, name: member.name, email: member.email },
        action === "approve" ? "Welfare request approved" : "Welfare request rejected",
        `${WELFARE_LABELS[request.requestType] ?? request.requestType} — ${formatKes(request.amountRequested)}.`,
        action === "approve" ? "approval" : "rejection",
      );
    }
  } else if (action === "pay-mpesa") {
    try {
      const result = await sendWelfarePayout({ requestId: id, adminId: admin.id });
      await logAdminAction(admin.id, "Welfare paid by transfer", `request=${id} ref=${result.reference ?? "-"}`);
    } catch (error) {
      redirect(`/admin/welfare?error=${encodeURIComponent(error instanceof Error ? error.message : "Payout failed")}`);
    }
  } else if (action === "pay") {
    await markWelfarePaid({ id, adminId: admin.id, method: String(formData.get("method") ?? "cash") });
    await logAdminAction(admin.id, "Welfare paid", `request=${id}`);
  }

  redirect("/admin/welfare?ok=1");
}

export default async function AdminWelfarePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const rows = await db
    .select({ request: welfareRequests, name: members.name, phone: members.phone })
    .from(welfareRequests)
    .leftJoin(members, eq(members.id, welfareRequests.memberId))
    .orderBy(desc(welfareRequests.createdAt));

  return (
    <div className="space-y-6">
      <PageHeader title="Welfare" subtitle="Decide claims and record payouts." />

      {params.error ? <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{params.error}</p> : null}
      {params.ok ? <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">Saved.</p> : null}

      <Card title="Claims">
        {rows.length === 0 ? (
          <Empty>No welfare claims yet.</Empty>
        ) : (
          <Table head={["Member", "Type", "Requested", "Status", "Action"]}>
            {rows.map(({ request, name, phone }) => (
              <tr key={request.id}>
                <td className="py-2 pr-4">
                  <p className="font-medium text-gray-900">{name ?? "—"}</p>
                  <p className="text-xs text-gray-500">{phone}</p>
                </td>
                <td className="py-2 pr-4 text-gray-700">{WELFARE_LABELS[request.requestType] ?? request.requestType}</td>
                <td className="py-2 pr-4">{formatKes(request.amountRequested)}</td>
                <td className="py-2 pr-4"><Status value={request.status} /></td>
                <td className="py-2">
                  <div className="flex flex-wrap justify-end gap-2">
                    {request.status === "pending" ? (
                      <>
                        <form action={act}>
                          <input type="hidden" name="id" value={request.id} />
                          <input type="hidden" name="action" value="approve" />
                          <button className={buttonClass + " !px-3 !py-1 !text-xs"}>Approve</button>
                        </form>
                        <form action={act}>
                          <input type="hidden" name="id" value={request.id} />
                          <input type="hidden" name="action" value="reject" />
                          <button className="rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-50">
                            Reject
                          </button>
                        </form>
                      </>
                    ) : null}
                    {request.status === "approved" ? (
                      <>
                      <form action={act}>
                        <input type="hidden" name="id" value={request.id} />
                        <input type="hidden" name="action" value="pay" />
                        <input type="hidden" name="method" value="cash" />
                        <button className={buttonClass + " !px-3 !py-1 !text-xs"}>Mark paid</button>
                      </form>
                      <form action={act}>
                        <input type="hidden" name="id" value={request.id} />
                        <input type="hidden" name="action" value="pay-mpesa" />
                        <button className="rounded-lg border border-brand-200 px-3 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50">
                          Pay by transfer
                        </button>
                      </form>
                      </>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
