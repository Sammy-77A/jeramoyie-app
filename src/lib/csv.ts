/**
 * Spreadsheet-friendly CSV: a BOM so Excel opens it as UTF-8, CRLF line
 * endings, and RFC 4180 quoting for anything containing a comma, quote or
 * newline. Numbers stay unquoted so Excel treats them as numbers.
 */
export function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const escape = (value: string | number | null | undefined): string => {
    if (value === null || value === undefined) return "";
    if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
    const text = String(value);
    if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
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
