"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { messageOf } from "@/lib/errors";
import {
  applyOpeningBalances,
  meaningfulEntries,
  openingOverview,
  type OpeningEntry,
  type OpeningIssue,
  type OpeningRow,
} from "@/lib/services/opening-balances";

export type OpeningState = {
  status: "idle" | "preview" | "done";
  error?: string;
  preview?: {
    rows: OpeningRow[];
    totals: { savings: number; shares: number; welfare: number };
    skipped: OpeningIssue[];
  };
  applied?: number;
  skipped?: OpeningIssue[];
};

const MAX = 50_000_000;

function readAmount(formData: FormData, key: string): number | null {
  const raw = String(formData.get(key) ?? "").replace(/,/g, "").trim();
  if (raw === "") return 0;
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  if (value < 0 || value > MAX) return null;
  return Math.round(value * 100) / 100;
}

/** Preview first, write only when the admin confirms the same numbers. */
export async function submitOpening(_prev: OpeningState, formData: FormData): Promise<OpeningState> {
  const admin = await requireAdmin();
  const intent = String(formData.get("intent") ?? "preview");

  let overview: OpeningRow[];
  try {
    overview = await openingOverview();
  } catch (error) {
    return { status: "idle", error: messageOf(error, "Could not read the current books") };
  }

  const entries: OpeningEntry[] = [];
  const byId = new Map(overview.map((row) => [row.memberId, row]));

  for (const row of overview) {
    const savings = readAmount(formData, `savings_${row.memberId}`);
    const shares = readAmount(formData, `shares_${row.memberId}`);
    const welfare = readAmount(formData, `welfare_${row.memberId}`);

    if (savings === null || shares === null || welfare === null) {
      return { status: "idle", error: `Check the amounts for ${row.name}: use numbers from 0 up.` };
    }
    entries.push({ memberId: row.memberId, savings, shares, welfare });
  }

  const meaningful = meaningfulEntries(entries);
  if (meaningful.length === 0) {
    return { status: "idle", error: "Nothing to post — enter at least one amount." };
  }

  const rows = meaningful
    .map((entry) => ({ ...byId.get(entry.memberId)!, ...entry }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const totals = meaningful.reduce(
    (sum, e) => ({
      savings: sum.savings + e.savings,
      shares: sum.shares + e.shares,
      welfare: sum.welfare + e.welfare,
    }),
    { savings: 0, shares: 0, welfare: 0 },
  );
  const skipped: OpeningIssue[] = rows
    .filter((row) => row.alreadyPosted)
    .map((row) => ({ name: row.name, reason: "already has an opening balance — will be left untouched" }));

  if (intent !== "apply") {
    return { status: "preview", preview: { rows, totals, skipped } };
  }

  let result: { applied: number; skipped: OpeningIssue[] } | null = null;
  let failure: string | null = null;
  try {
    result = await applyOpeningBalances(entries, admin.id);
  } catch (error) {
    failure = messageOf(error, "Could not post the balances");
  }

  if (failure) {
    return { status: "preview", preview: { rows, totals, skipped }, error: failure };
  }

  revalidatePath("/admin/finance");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/savings");
  // redirect() throws, so it must sit outside the try/catch above.
  redirect(`/admin/finance/opening?posted=${result?.applied ?? 0}&skipped=${result?.skipped.length ?? 0}`);
}
