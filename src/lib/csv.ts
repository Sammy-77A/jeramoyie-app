/**
 * Spreadsheet-friendly CSV: a BOM so Excel opens it as UTF-8, CRLF line
 * endings, and RFC 4180 quoting.
 *
 * Every text value is quoted, deliberately. Excel otherwise reads a bare
 * 254790370094 as a number and shows it as 2.5479E+11, and eats the leading
 * zero of a national ID like 0559328. Numbers are written unquoted so they can
 * still be summed.
 */
export function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const escape = (value: string | number | null | undefined): string => {
    if (value === null || value === undefined) return "";
    if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
    return `"${String(value).replace(/"/g, '""')}"`;
  };

  const lines = [headers.map(escape).join(",")];
  for (const row of rows) lines.push(row.map(escape).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function csvResponse(filename: string, csv: string): Response {
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export function datedFilename(prefix: string, when = new Date()): string {
  return `${prefix}-${when.toISOString().slice(0, 10)}.csv`;
}
