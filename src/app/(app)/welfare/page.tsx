import { redirect } from "next/navigation";
import { requirePaidMember } from "@/lib/auth";
import { createWelfareRequest, welfareBalance, welfareRequestsForMember, WELFARE_LABELS } from "@/lib/services/welfare";
import { amountSchema, formToObject } from "@/lib/validation";
import { formatKes } from "@/lib/money";
import { Card, Empty, Money, PageHeader, Status, Table, buttonClass, inputClass, labelClass } from "@/components/ui";

export const metadata = { title: "Welfare" };

async function requestAction(formData: FormData) {
  "use server";
  const member = await requirePaidMember();
  const data = formToObject(formData);
  try {
    const amount = amountSchema.parse(data.amount);
    await createWelfareRequest({
      memberId: member.id,
      type: (data.type as "death_member" | "death_parent" | "death_child" | "emergency" | "other") ?? "other",
      amount,
      description: data.description,
    });
    redirect("/welfare?sent=1");
  } catch (error) {
    redirect(`/welfare?error=${encodeURIComponent(error instanceof Error ? error.message : "Could not submit")}`);
  }
}

export default async function WelfarePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string }>;
}) {
  const member = await requirePaidMember();
  const params = await searchParams;
  const [balance, requests] = await Promise.all([welfareBalance(member.id), welfareRequestsForMember(member.id)]);

  return (
    <div className="space-y-6">
      <PageHeader title="Welfare" subtitle="Contributions protect the group when a member needs support." />

      {params.error ? <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{params.error}</p> : null}
      {params.sent ? <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">Request submitted for committee review.</p> : null}

      <Card title="Your welfare balance">
        <p className="text-3xl font-bold text-gray-900">{formatKes(balance)}</p>
        <p className="mt-1 text-xs text-gray-500">Paid into the welfare pool so far.</p>
      </Card>

      <Card title="Request support">
        <form action={requestAction} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="type">Type</label>
              <select id="type" name="type" className={inputClass} defaultValue="emergency">
                {Object.entries(WELFARE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="amount">Amount requested (KSh)</label>
              <input id="amount" name="amount" inputMode="decimal" required className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="description">Explain the situation</label>
            <textarea id="description" name="description" rows={3} className={inputClass} />
          </div>
          <button type="submit" className={buttonClass}>Submit request</button>
        </form>
      </Card>

      <Card title="Your requests">
        {requests.length === 0 ? (
          <Empty>No welfare requests yet.</Empty>
        ) : (
          <Table head={["Date", "Type", "Requested", "Approved", "Status"]}>
            {requests.map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-4 text-gray-600">{new Date(r.createdAt).toLocaleDateString("en-KE")}</td>
                <td className="py-2 pr-4 text-gray-700">{WELFARE_LABELS[r.requestType] ?? r.requestType}</td>
                <td className="py-2 pr-4"><Money value={r.amountRequested} /></td>
                <td className="py-2 pr-4 text-gray-600">{r.amountApproved ? formatKes(r.amountApproved) : "—"}</td>
                <td className="py-2"><Status value={r.status} /></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
