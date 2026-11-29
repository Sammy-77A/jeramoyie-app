import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members, welfareRequests } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { decideWelfareRequest, markWelfarePaid, WELFARE_LABELS } from "@/lib/services/welfare";
import { sendWelfarePayout } from "@/lib/services/payouts";
import { payoutsAvailable } from "@/lib/payments";
import { logAdminAction } from "@/lib/services/audit";
import { notify } from "@/lib/notify";
import { formatKes } from "@/lib/money";
import { Alert, buttonClass, buttonOutlineClass, Card, Empty, PageHeader, Status, Table } from "@/components/ui";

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
    const method = String(formData.get("method")) === "mpesa" ? "mpesa" : "cash";
    const reference = String(formData.get("reference") ?? "").trim().slice(0, 40);
    await markWelfarePaid({ id, adminId: admin.id, method, reference });
    await logAdminAction(admin.id, "Welfare paid", `request=${id} method=${method} ref=${reference || "-"}`);

    const amount = request.amountApproved ?? request.amountRequested;
    const [member] = await db.select().from(members).where(eq(members.id, request.memberId)).limit(1);
    if (member) {
      await notify(
        { userType: "member", userId: member.id, name: member.name, email: member.email },
        "Welfare payment sent",
        `${formatKes(amount)} for your ${(WELFARE_LABELS[request.requestType] ?? request.requestType).toLowerCase()} claim was paid by ${
          method === "mpesa" ? "M-Pesa" : "cash"
        }${reference ? ` (reference ${reference})` : ""}.`,
        "payment",
      ).catch(() => undefined);
    }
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
      <PageHeader
        compact
        title="Welfare"
        subtitle="Decide claims and record payouts."
        action={
          <a href="/admin/welfare/export" className={buttonOutlineClass}>
            Export PDF
          </a>
        }
      />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.ok ? <Alert tone="success">Saved.</Alert> : null}

      <Card title="Claims">
        {rows.length === 0 ? (
          <Empty>No welfare claims yet.</Empty>
        ) : (
          <Table head={["Member", "Type", "Requested", "Status", "Action"]}>
            {rows.map(({ request, name, phone }) => (
              <tr key={request.id}>
                <td className="py-2 pr-4">
                  <p className="font-medium text-ink">{name ?? "—"}</p>
                  <p className="text-xs text-muted">{phone}</p>
                </td>
                <td className="py-2 pr-4 text-body">{WELFARE_LABELS[request.requestType] ?? request.requestType}</td>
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
                          <button className="border border-accent-200 bg-surface px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-accent-600 transition hover:bg-accent-50">
                            Reject
                          </button>
                        </form>
                      </>
                    ) : null}
                    {request.status === "approved" ? (
                      <>
                        <form action={act} className="flex flex-wrap items-center justify-end gap-2">
                          <input type="hidden" name="id" value={request.id} />
                          <input type="hidden" name="action" value="pay" />
                          <label className="sr-only" htmlFor={`wmethod-${request.id}`}>Method</label>
                          <select
                            id={`wmethod-${request.id}`}
                            name="method"
                            defaultValue="cash"
                            className="border border-line bg-surface px-2 py-1.5 text-xs text-ink"
                          >
                            <option value="cash">Cash</option>
                            <option value="mpesa">M-Pesa</option>
                          </select>
                          <label className="sr-only" htmlFor={`wref-${request.id}`}>Reference</label>
                          <input
                            id={`wref-${request.id}`}
                            name="reference"
                            placeholder="Code or note"
                            maxLength={40}
                            className="w-32 border border-line bg-surface px-2 py-1.5 text-xs text-ink"
                          />
                          <button className={buttonClass + " !px-3 !py-1.5 text-[0.62rem]"}>Record payment</button>
                        </form>
                        {payoutsAvailable() ? (
                          <form action={act}>
                            <input type="hidden" name="id" value={request.id} />
                            <input type="hidden" name="action" value="pay-mpesa" />
                            <button className="border border-line px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted hover:text-ink">
                              Send by provider
                            </button>
                          </form>
                        ) : null}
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
