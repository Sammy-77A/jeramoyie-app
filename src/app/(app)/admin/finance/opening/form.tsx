"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { submitOpening, type OpeningState } from "./actions";
import { formatKes } from "@/lib/money";
import { Alert, buttonClass, buttonOutlineClass, inputClass } from "@/components/ui";
import type { OpeningRow } from "@/lib/services/opening-balances";

const initial: OpeningState = { status: "idle" };

type RowValues = { savings: string; shares: string; welfare: string };

export function OpeningBalancesForm({ rows }: { rows: OpeningRow[] }) {
  const [state, action, pending] = useActionState(submitOpening, initial);

  // Controlled inputs: the preview re-render must not lose what was typed,
  // because the confirm step submits the very same fields.
  const [values, setValues] = useState<Record<number, RowValues>>(() =>
    Object.fromEntries(
      rows.map((row) => [
        row.memberId,
        {
          savings: row.savings ? String(row.savings) : "",
          shares: row.shares ? String(row.shares) : "",
          welfare: row.welfare ? String(row.welfare) : "",
        },
      ]),
    ),
  );

  const setValue = (memberId: number, field: keyof RowValues, value: string) =>
    setValues((prev) => ({ ...prev, [memberId]: { ...prev[memberId], [field]: value } }));

  return (
    <form action={action} className="space-y-5">
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}

      {state.status === "preview" && state.preview ? (
        <section className="jm-block">
          <header className="border-b border-line px-6 py-4">
            <p className="jm-eyebrow">Review</p>
            <h2 className="mt-1 text-base font-semibold tracking-tight text-ink">
              Check the numbers before they reach the books
            </h2>
            <p className="mt-1 text-xs text-muted">
              Nothing is written until you press Confirm. Rows already carrying an opening balance are skipped.
            </p>
          </header>
          <div className="overflow-x-auto px-6 py-5">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-line">
                  {["Member", "Savings", "Shares", "Welfare", "New total (savings)"].map((h, i) => (
                    <th
                      key={h}
                      className={`pb-3 pr-5 text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted ${
                        i === 0 ? "" : "text-right"
                      }`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {state.preview.rows.map((row) => (
                  <tr key={row.memberId} className={row.alreadyPosted ? "opacity-50" : ""}>
                    <td className="py-2.5 pr-5 text-body">
                      {row.name}
                      {row.alreadyPosted ? <span className="ml-2 text-[0.6rem] uppercase tracking-wider text-muted">skip</span> : null}
                    </td>
                    <td className="jm-numeric py-2.5 pr-5 text-right text-ink">{formatKes(row.savings)}</td>
                    <td className="jm-numeric py-2.5 pr-5 text-right text-ink">{formatKes(row.shares)}</td>
                    <td className="jm-numeric py-2.5 pr-5 text-right text-ink">{formatKes(row.welfare)}</td>
                    <td className="jm-numeric py-2.5 text-right text-body">
                      {formatKes(row.currentSavings + row.savings)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line-strong">
                  <td className="pt-3 text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted">Totals</td>
                  <td className="jm-numeric pt-3 pr-5 text-right font-semibold text-ink">{formatKes(state.preview.totals.savings)}</td>
                  <td className="jm-numeric pt-3 pr-5 text-right font-semibold text-ink">{formatKes(state.preview.totals.shares)}</td>
                  <td className="jm-numeric pt-3 pr-5 text-right font-semibold text-ink">{formatKes(state.preview.totals.welfare)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-6 py-4">
            <button type="submit" name="intent" value="apply" className={buttonClass} disabled={pending}>
              {pending ? "Posting…" : "Confirm and post"}
            </button>
            <p className="text-xs text-muted">Writes one ledger row per book, tagged “Opening balance”.</p>
          </div>
        </section>
      ) : null}

      <section className="jm-block overflow-hidden">
        <header className="border-b border-line px-6 py-4">
          <p className="jm-eyebrow">Opening balances</p>
          <h2 className="mt-1 text-base font-semibold tracking-tight text-ink">
            What each member already holds
          </h2>
          <p className="mt-1 text-xs text-muted">
            Enter the cash and shares held at the first meeting. Leave a book at 0 if the member has nothing in it.
          </p>
        </header>
        <div className="overflow-x-auto px-6 py-5">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                {["Member", "Savings", "Shares", "Welfare"].map((h, i) => (
                  <th
                    key={h}
                    className={`pb-3 pr-4 text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted last:pr-0 ${
                      i > 0 ? "text-right" : ""
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.memberId}>
                  <td className="py-2.5 pr-4">
                    <p className="text-ink">{row.name}</p>
                    <p className="text-[0.68rem] text-muted">
                      {row.phone}
                      {row.alreadyPosted ? (
                        <span className="ml-2 text-accent-600">· opening posted</span>
                      ) : row.currentSavings + row.currentShares + row.currentWelfare > 0 ? (
                        <span className="ml-2">· holds {formatKes(row.currentSavings + row.currentShares + row.currentWelfare)}</span>
                      ) : null}
                    </p>
                  </td>
                  <td className="py-2.5 pr-4">
                    <input
                      name={`savings_${row.memberId}`}
                      inputMode="decimal"
                      placeholder="0.00"
                      value={values[row.memberId]?.savings ?? ""}
                      onChange={(event) => setValue(row.memberId, "savings", event.target.value)}
                      className={`${inputClass} w-32 text-right placeholder:text-muted`}
                      aria-label={`Savings for ${row.name}`}
                    />
                  </td>
                  <td className="py-2.5 pr-4">
                    <input
                      name={`shares_${row.memberId}`}
                      inputMode="decimal"
                      placeholder="0.00"
                      value={values[row.memberId]?.shares ?? ""}
                      onChange={(event) => setValue(row.memberId, "shares", event.target.value)}
                      className={`${inputClass} w-32 text-right placeholder:text-muted`}
                      aria-label={`Shares for ${row.name}`}
                    />
                  </td>
                  <td className="py-2.5">
                    <input
                      name={`welfare_${row.memberId}`}
                      inputMode="decimal"
                      placeholder="0.00"
                      value={values[row.memberId]?.welfare ?? ""}
                      onChange={(event) => setValue(row.memberId, "welfare", event.target.value)}
                      className={`${inputClass} w-32 text-right placeholder:text-muted`}
                      aria-label={`Welfare for ${row.name}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-6 py-4">
          <button type="submit" name="intent" value="preview" className={buttonOutlineClass} disabled={pending}>
            {pending ? "Checking…" : "Preview"}
          </button>
          <p className="text-xs text-muted">Preview first — the second button is the one that writes.</p>
        </div>
      </section>
    </form>
  );
}
