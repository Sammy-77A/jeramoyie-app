/** Money is stored as numeric(14,2); format for display and compare as numbers. */
export function formatKes(value: string | number | null | undefined): string {
  const n = typeof value === "string" ? Number(value) : (value ?? 0);
  if (!Number.isFinite(n)) return "KSh 0.00";
  return `KSh ${n.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function toNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const n = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(n) ? n : 0;
}

/** Rounds to 2dp and returns a string Postgres numeric columns accept. */
export function decimal(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2);
}
