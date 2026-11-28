import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { booksTotals, openingOverview, OPENING_MARKER } from "@/lib/services/opening-balances";
import { formatKes } from "@/lib/money";
import { Alert, Card, Empty, PageHeader, Stat, buttonOutlineClass } from "@/components/ui";
import { OpeningBalancesForm } from "./form";

export const metadata = { title: "Opening balances" };

export default async function OpeningBalancesPage({
  searchParams,
}: {
  searchParams: Promise<{ posted?: string; skipped?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const [rows, totals] = await Promise.all([openingOverview(), booksTotals()]);
  const posted = Number(params.posted ?? 0);
  const skippedCount = Number(params.skipped ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        title="Opening balances"
        subtitle="Load the cash and shares the group already holds, once."
        action={
          <Link href="/admin/finance" className={buttonOutlineClass}>
            Back to finance
          </Link>
        }
      />

      {posted > 0 ? (
        <Alert tone="success">
          Posted opening balances for {posted} member{posted === 1 ? "" : "s"}. Each book now shows the opening
          row and the office log holds the totals.
          {skippedCount > 0
            ? ` ${skippedCount} member${skippedCount === 1 ? " already had an opening balance and was left untouched." : "s already had opening balances and were left untouched."}`
            : ""}
        </Alert>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-3">
        <Stat label="Savings on the books" value={formatKes(totals.savings)} note="Normal savings, all members" />
        <Stat label="Share capital" value={formatKes(totals.shares)} note="Table banking" />
        <Stat label="Welfare pool" value={formatKes(totals.welfare)} note="Contributions received" />
      </div>

      <Card title="How this works" subtitle="Read this before posting.">
        <ul className="space-y-2 text-sm leading-relaxed text-body">
          <li>
            <span className="font-semibold text-ink">Preview first.</span> Nothing is written until you press
            Confirm, and the review lists every new total.
          </li>
          <li>
            <span className="font-semibold text-ink">One row per book.</span> Each amount becomes a ledger entry
            described “{OPENING_MARKER}”, so savings, shares and welfare histories stay readable years later.
          </li>
          <li>
            <span className="font-semibold text-ink">Cannot double post.</span> A member who already has an
            opening balance is skipped, so revisiting this page is safe.
          </li>
          <li>
            <span className="font-semibold text-ink">Audit trail.</span> The run is recorded in the office log
            with the member count and the three totals.
          </li>
        </ul>
      </Card>

      {rows.length === 0 ? (
        <Card title="Members">
          <Empty>No active paid-up members yet.</Empty>
        </Card>
      ) : (
        <OpeningBalancesForm rows={rows} />
      )}
    </div>
  );
}
