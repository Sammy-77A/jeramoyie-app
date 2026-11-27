import { redirect } from "next/navigation";
import { requirePaidMember } from "@/lib/auth";
import { createWelfareRequest, welfareBalance, welfareRequestsForMember, WELFARE_LABELS } from "@/lib/services/welfare";
import { amountSchema, formToObject } from "@/lib/validation";
import { formatKes } from "@/lib/money";
import { Alert, Card, Empty, Money, PageHeader, Stat, Status, Table, buttonClass, inputClass, labelClass } from "@/components/ui";
import { messageOf } from "@/lib/errors";

export const metadata = { title: "Welfare" };

async function requestAction(formData: FormData) {
  "use server";
  const member = await requirePaidMember();
  const data = formToObject(formData);
  let failure: string | null = null;

  try {
    const amount = amountSchema.parse(data.amount);
    await createWelfareRequest({
      memberId: member.id,
      type: (data.type as "death_member" | "death_parent" | "death_child" | "emergency" | "other") ?? "other",
      amount,
      description: data.description,
    });
  } catch (error) {
    failure = messageOf(error, "Could not submit");
  }

  if (failure) redirect(`/welfare?error=${encodeURIComponent(failure)}`);
  redirect("/welfare?sent=1");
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

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.sent ? <Alert tone="success">Request submitted for committee review.</Alert> : null}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Request support" subtitle="The committee reviews every request at the next meeting.">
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
                <input
                  id="amount"
                  name="amount"
                  inputMode="decimal"
                  required
                  className={inputClass}
                  placeholder="e.g. 5000"
                />
              </div>
            </div>
            <div>
              <label className={labelClass} htmlFor="description">Explain the situation</label>
              <textarea
                id="description"
                name="description"
                rows={4}
                className={inputClass}
                placeholder="What happened, and what the money is needed for."
              />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button type="submit" className={buttonClass}>Submit request</button>
              <p className="text-xs text-muted">Approved amounts are paid out by the treasurer.</p>
            </div>
          </form>
        </Card>

        <div className="space-y-5">
          <Stat
            label="Your welfare balance"
            value={formatKes(balance)}
            note="Paid into the welfare pool so far."
            tone="jade"
          />
          <Card title="What welfare covers" subtitle="Contributions fund these events for every member.">
            <ul className="divide-y divide-line">
              {Object.entries(WELFARE_LABELS).map(([, label]) => (
                <li key={label} className="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
                  <span className="text-body">{label}</span>
                  <span className="text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-muted">Covered</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Card title="Your requests">
        {requests.length === 0 ? (
          <Empty>No welfare requests yet.</Empty>
        ) : (
          <Table head={["Date", "Type", "Requested", "Approved", "Status"]}>
            {requests.map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-4 text-body">{new Date(r.createdAt).toLocaleDateString("en-KE")}</td>
                <td className="py-2 pr-4 text-body">{WELFARE_LABELS[r.requestType] ?? r.requestType}</td>
                <td className="py-2 pr-4"><Money value={r.amountRequested} /></td>
                <td className="py-2 pr-4 text-body">{r.amountApproved ? formatKes(r.amountApproved) : "—"}</td>
                <td className="py-2"><Status value={r.status} /></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
