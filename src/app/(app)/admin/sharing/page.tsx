import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { dividendPreview, pendingPayouts, runDividends } from "@/lib/services/sharing";
import { sendDividendPayouts } from "@/lib/services/payouts";
import { payoutsAvailable } from "@/lib/payments";
import { logAdminAction } from "@/lib/services/audit";
import { formatKes } from "@/lib/money";
import { Card, Empty, PageHeader, Table, buttonClass } from "@/components/ui";

export const metadata = { title: "Dividends" };

async function distribute(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const year = Number(formData.get("year")) || new Date().getFullYear();

  try {
    const result = await runDividends({ adminId: admin.id, cycleYear: year });
    await logAdminAction(admin.id, "Dividend run", `year=${year} total=${result.total}`);
    redirect(`/admin/sharing?ok=${encodeURIComponent(`${result.total.toFixed(2)} across ${result.paid} members`)}`);
  } catch (error) {
    redirect(`/admin/sharing?error=${encodeURIComponent(error instanceof Error ? error.message : "Run failed")}`);
  }
}

async function sendPayouts(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const year = Number(formData.get("year")) || new Date().getFullYear();
  try {
    const result = await sendDividendPayouts({ cycleYear: year });
    await logAdminAction(admin.id, "Dividend payouts sent", `year=${year} sent=${result.sent} failed=${result.failed}`);
    redirect(`/admin/sharing?ok=${encodeURIComponent(`${result.sent} sent, ${result.failed} failed, ${result.skipped} skipped`)}`);
  } catch (error) {
    redirect(`/admin/sharing?error=${encodeURIComponent(error instanceof Error ? error.message : "Payout failed")}`);
  }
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dividends"
        subtitle={`Distributable profit is the penalties collected. Shared by savings + weekly contributions.`}
      />

      {params.error ? <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{params.error}</p> : null}
      {params.ok ? <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">Run recorded: {params.ok}</p> : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card title="Cycle"><p className="text-xl font-bold">{year}</p></Card>
        <Card title="Profit pool"><p className="text-xl font-bold">{formatKes(preview.profit)}</p></Card>
        <Card title="Members with weight"><p className="text-xl font-bold">{preview.rows.length}</p></Card>
      </div>

      <Card title="Preview">
        {preview.rows.length === 0 ? (
          <Empty>Nobody has a dividend weight yet.</Empty>
        ) : (
          <Table head={["Member", "Weight", "Payout method", "Amount"]}>
            {preview.rows.map((r) => (
              <tr key={r.memberId}>
                <td className="py-2 pr-4 text-gray-900">{r.name}</td>
                <td className="py-2 pr-4 text-gray-600">{formatKes(r.weight)}</td>
                <td className="py-2 pr-4 capitalize text-gray-700">{r.payout}</td>
                <td className="py-2 font-semibold text-gray-900">{formatKes(r.amount)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {queue.length > 0 ? (
        <Card title="Pending payouts" subtitle={`${queue.length} members owed money by mobile transfer`}>
          <Table head={["Member", "Amount", "Method"]}>
            {queue.map((q) => (
              <tr key={q.id}>
                <td className="py-2 pr-4 text-gray-700">#{q.memberId}</td>
                <td className="py-2 pr-4">{formatKes(q.amountPaid)}</td>
                <td className="py-2 capitalize text-gray-600">{q.payoutMethod}</td>
              </tr>
            ))}
          </Table>
          <form action={sendPayouts} className="mt-4 flex items-center gap-3">
            <input type="hidden" name="year" value={year} />
            <button type="submit" className={buttonClass} disabled={!payoutsAvailable()}>
              Send {queue.length} payout{queue.length === 1 ? "" : "s"}
            </button>
            {!payoutsAvailable() ? (
              <span className="text-xs text-gray-500">Connect a payout provider, or pay cash and mark them settled.</span>
            ) : null}
          </form>
        </Card>
      ) : null}

      <Card title="Run distribution">
        {preview.alreadyRun ? (
          <p className="text-sm text-gray-600">
            A run already exists for {year}. Re-running is blocked so nobody is paid twice.
          </p>
        ) : (
          <form action={distribute} className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="year" value={year} />
            <button type="submit" className={buttonClass} disabled={preview.profit <= 0}>
              Distribute {formatKes(preview.profit)}
            </button>
            <p className="text-xs text-gray-500">
              Members whose preference is M-Pesa are recorded as pending payouts for the B2C step.
            </p>
          </form>
        )}
      </Card>
    </div>
  );
}
