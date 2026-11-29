/**
 * Calendar-day formatting. Postgres `date` columns arrive as `YYYY-MM-DD`, and
 * `new Date("2026-11-29")` is parsed as UTC midnight, which prints the previous
 * day west of Greenwich. Splitting the string avoids that shift entirely.
 */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDay(value: string | Date | null | undefined): string {
  if (!value) return "—";
  if (value instanceof Date) {
    return `${String(value.getDate()).padStart(2, "0")} ${MONTHS[value.getMonth()]} ${value.getFullYear()}`;
  }
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return value;
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
}

/** Date plus 24-hour time, used for audit stamps and minutes revisions. */
export function formatStamp(value: string | Date): string {
  const d = value instanceof Date ? value : new Date(value);
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${formatDay(d)} · ${time}`;
}

/** True for a `YYYY-MM-DD` string that names a real calendar day. */
export function isIsoDay(value: string | undefined | null): boolean {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Weekday name for a calendar day, e.g. "Saturday". */
export function weekdayOf(value: string): string {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
    new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  ];
}
