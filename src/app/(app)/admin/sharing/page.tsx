import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { dividendPreview, pendingPayouts, runDividends, settleDividendPayout } from "@/lib/services/sharing";
import { sendDividendPayouts } from "@/lib/services/payouts";
import { payoutsAvailable } from "@/lib/payments";
import { logAdminAction } from "@/lib/services/audit";
import { notify } from "@/lib/notify";
import { formatKes } from "@/lib/money";
import { Alert, Card, Empty, PageHeader, Table, buttonClass } from "@/components/ui";
import { messageOf } from "@/lib/errors";

export const metadata = { title: "Dividends" };

async function distribute(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const year = Number(formData.get("year")) || new Date().getFullYear();

  let ok: string | null = null;
  let failure: string | null = null;

  try {
    const result = await runDividends({ adminId: admin.id, cycleYear: year });
    await logAdminAction(admin.id, "Dividend run", `year=${year} total=${result.total}`);
    ok = `${result.total.toFixed(2)} across ${result.paid} members`;
  } catch (error) {
    failure = messageOf(error, "Run failed");
  }

  if (failure) redirect(`/admin/sharing?error=${encodeURIComponent(failure)}`);
  redirect(`/admin/sharing?ok=${encodeURIComponent(ok ?? "")}`);
}

/** Hand-paid dividends: cash at the meeting, or an M-Pesa transfer from the office phone. */
async function settlePayout(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const payoutId = Number(formData.get("payoutId"));
  const method = String(formData.get("method")) === "cash" ? "cash" : "mpesa";
  const reference = String(formData.get("reference") ?? "").trim();

  let failure: string | null = null;
  try {
    const result = await settleDividendPayout({ payoutId, adminId: admin.id, method, reference });
    await logAdminAction(admin.id, "Dividend paid", `payout=${payoutId} method=${method} ref=${reference || "-"}`);

    const [member] = await db.select().from(members).where(eq(members.id, result.memberId)).limit(1);
    if (member) {
      await notify(
        { userType: "member", userId: member.id, name: member.name, email: member.email },
        "Dividend paid",
        `${formatKes(result.amount)} was paid to you by ${method === "cash" ? "cash at the meeting" : "M-Pesa"}${
          reference ? ` (reference ${reference})` : ""
        }.`,
        "payment",
      ).catch(() => undefined);
    }
  } catch (error) {
    failure = messageOf(error, "Could not record the payout");
  }

  if (failure) redirect(`/admin/sharing?error=${encodeURIComponent(failure)}`);
  redirect("/admin/sharing?ok=paid");
}

async function sendPayouts(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const year = Number(formData.get("year")) || new Date().getFullYear();
  let ok: string | null = null;
  let failure: string | null = null;

  try {
    const result = await sendDividendPayouts({ cycleYear: year });
    await logAdminAction(admin.id, "Dividend payouts sent", `year=${year} sent=${result.sent} failed=${result.failed}`);
    ok = `${result.sent} sent, ${result.failed} failed, ${result.skipped} skipped`;
  } catch (error) {
    failure = messageOf(error, "Payout failed");
  }

  if (failure) redirect(`/admin/sharing?error=${encodeURIComponent(failure)}`);
  redirect(`/admin/sharing?ok=${encodeURIComponent(ok ?? "")}`);
}

export default async function AdminSharingPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; year?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const year = Number(params.year) || new Date().getFullYear();
  const preview = await dividendPreview(year);
  const queue = await pendingPayouts(year);
  const automatic = payoutsAvailable();
  const owed = queue.reduce((sum, row) => sum + Number(row.payout.amountPaid), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        title="Dividends"
        subtitle="Distributable profit is the penalties collected. Shared by savings + weekly contributions."
      />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.ok === "paid" ? (
        <Alert tone="success">Payout recorded and the member was told.</Alert>
      ) : params.ok ? (
        <Alert tone="success">Run recorded: {params.ok}</Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card title="Cycle">
          <p className="text-xl font-bold">{year}</p>
        </Card>
        <Card title="Profit pool">
          <p className="text-xl font-bold">{formatKes(preview.profit)}</p>
        </Card>
        <Card title="Members with weight">
          <p className="text-xl font-bold">{preview.rows.length}</p>
        </Card>
      </div>

      {queue.length > 0 ? (
        <Card
          title="Payouts to hand over"
          subtitle={`${queue.length} member${queue.length === 1 ? "" : "s"} owed ${formatKes(owed)}. Pay from the M-Pesa phone or in cash, then record it here.`}
        >
          <Table
            head={[
              "Member",
              { label: "Amount", align: "right" },
              "Method chosen",
              "Record payment",
            ]}
          >
            {queue.map(({ payout, name, phone }) => (
              <tr key={payout.id}>
                <td className="py-2.5 pr-4">
                  <p className="text-ink">{name ?? `#${payout.memberId}`}</p>
                  <p className="text-xs text-muted">{phone}</p>
                </td>
                <td className="jm-numeric py-2.5 pr-4 text-right font-semibold text-ink">
                  {formatKes(payout.amountPaid)}
                </td>
                <td className="py-2.5 pr-4 capitalize text-body">{payout.payoutMethod}</td>
                <td className="py-2.5">
                  <form action={settlePayout} className="flex flex-wrap items-center justify-end gap-2">
                    <input type="hidden" name="payoutId" value={payout.id} />
                    <label className="sr-only" htmlFor={`method-${payout.id}`}>
                      Method
                    </label>
                    <select
                      id={`method-${payout.id}`}
                      name="method"
                      defaultValue={payout.payoutMethod === "mpesa" ? "mpesa" : "cash"}
                      className="border border-line bg-surface px-2 py-1.5 text-xs text-ink"
                    >
                      <option value="mpesa">M-Pesa</option>
                      <option value="cash">Cash</option>
                    </select>
                    <label className="sr-only" htmlFor={`ref-${payout.id}`}>
                      Reference
                    </label>
                    <input
                      id={`ref-${payout.id}`}
                      name="reference"
                      placeholder="Code or note"
                      maxLength={40}
                      className="w-32 border border-line bg-surface px-2 py-1.5 text-xs text-ink"
                    />
                    <button className={buttonClass + " !px-3 !py-1.5 text-[0.62rem]"}>Mark paid</button>
                  </form>
                </td>
              </tr>
            ))}
          </Table>
          {automatic ? (
            <form action={sendPayouts} className="mt-4 flex items-center gap-3 border-t border-line pt-4">
              <input type="hidden" name="year" value={year} />
              <button type="submit" className={buttonClass}>
                Send all by provider instead
              </button>
              <span className="text-xs text-muted">Uses the configured payout adapter.</span>
            </form>
          ) : (
            <p className="mt-4 border-t border-line pt-4 text-xs text-muted">
              Payouts are recorded by hand for now: the M-Pesa collection gateway in use cannot send money out.
              When a provider that supports transfers is connected, the same screen will offer it.
            </p>
          )}
        </Card>
      ) : null}

      <Card title="Preview">
        {preview.rows.length === 0 ? (
          <Empty>Nobody has a dividend weight yet.</Empty>
        ) : (
          <Table head={["Member", "Weight", "Payout method", "Amount"]}>
            {preview.rows.map((r) => (
              <tr key={r.memberId}>
                <td className="py-2 pr-4 text-ink">{r.name}</td>
                <td className="py-2 pr-4 text-body">{formatKes(r.weight)}</td>
                <td className="py-2 pr-4 capitalize text-body">{r.payout}</td>
                <td className="py-2 font-semibold text-ink">{formatKes(r.amount)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Run distribution">
        {preview.alreadyRun ? (
          <p className="text-sm text-body">
            A run already exists for {year}. Re-running is blocked so nobody is paid twice.
          </p>
        ) : (
          <form action={distribute} className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="year" value={year} />
            <button type="submit" className={buttonClass} disabled={preview.profit <= 0}>
              Distribute {formatKes(preview.profit)}
            </button>
            <p className="text-xs text-muted">
              Members who chose M-Pesa are queued above for a hand payment; savings preferences are credited
              straight to savings.
            </p>
          </form>
        )}
      </Card>
    </div>
  );
}
