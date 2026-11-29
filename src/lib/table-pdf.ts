import "server-only";
import PDFDocument from "pdfkit";

export type Column = {
  header: string;
  /** Share of the printable width, e.g. 2 means twice as wide as 1. */
  weight: number;
  align?: "left" | "right";
  /** Numbers get thousands separators and are always right aligned. */
  money?: boolean;
};

export type TableSpec = {
  title: string;
  subtitle?: string;
  columns: Column[];
  rows: Array<Array<string | number | null | undefined>>;
  landscape?: boolean;
  footnote?: string;
};

const CRIMSON = "#9f1321";
const INK = "#16181c";
const BODY = "#4c5158";
const MUTED = "#8b9097";
const RULE = "#dedbd5";
const STRIPE = "#faf9f7";

const money = (value: number | string) => {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return String(value ?? "");
  return n.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

/**
 * A list on paper: title, generated-on line, a header that repeats on every
 * page, striped rows and a page footer. Everything uses the standard fonts so
 * nothing has to be embedded.
 */
export function buildTablePdf(spec: TableSpec): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: spec.landscape ? "landscape" : "portrait",
      margin: 40,
      bufferPages: true,
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = doc.page.margins.left;
    const pageWidth = doc.page.width - left - doc.page.margins.right;
    const bottom = doc.page.height - doc.page.margins.bottom - 34;
    const generated = new Date().toLocaleString("en-KE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const totalWeight = spec.columns.reduce((sum, c) => sum + c.weight, 0);
    const widths = spec.columns.map((c) => (c.weight / totalWeight) * pageWidth);
    const xs: number[] = [];
    widths.reduce((x, w, index) => {
      xs[index] = x;
      return x + w;
    }, left);

    const cell = (
      text: string,
      columnIndex: number,
      y: number,
      colour: string,
      bold = false,
      size = 8,
    ) => {
      const column = spec.columns[columnIndex];
      doc
        .fillColor(colour)
        .font(bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(size)
        .text(text, xs[columnIndex], y, {
          width: widths[columnIndex] - 8,
          align: column.align ?? "left",
          lineBreak: false,
          ellipsis: true,
        });
    };

    const drawHead = (y: number) => {
      doc.fillColor(MUTED).font("Helvetica-Bold").fontSize(6.5);
      spec.columns.forEach((c, index) => {
        doc.text(c.header.toUpperCase(), xs[index], y, {
          width: widths[index] - 8,
          align: c.align ?? "left",
          lineBreak: false,
          ellipsis: true,
        });
      });
      doc.moveTo(left, y + 11).lineTo(left + pageWidth, y + 11).lineWidth(0.6).strokeColor(RULE).stroke();
      return y + 17;
    };

    // ── masthead
    doc.rect(left, 40, 20, 20).fill(CRIMSON);
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(11).text("J", left + 6.5, 45);
    doc.fillColor(INK).font("Helvetica-Bold").fontSize(11).text("Jeramoyie", left + 27, 42);
    doc.fillColor(MUTED).font("Helvetica").fontSize(6).text("SAVINGS & CREDIT", left + 27, 54, { characterSpacing: 1.4 });
    doc
      .fillColor(MUTED)
      .font("Helvetica")
      .fontSize(7)
      .text(`Generated ${generated}`, left, 42, { width: pageWidth, align: "right" });

    doc.fillColor(INK).font("Helvetica").fontSize(16).text(spec.title, left, 74);
    doc
      .fillColor(BODY)
      .font("Helvetica")
      .fontSize(8)
      .text(
        [spec.subtitle, `${spec.rows.length} row${spec.rows.length === 1 ? "" : "s"}`]
          .filter(Boolean)
          .join("  |  "),
        left,
        96,
      );

    let y = drawHead(114);

    spec.rows.forEach((row, rowIndex) => {
      if (y > bottom) {
        doc.addPage();
        let headerY = 48;
        doc.fillColor(INK).font("Helvetica").fontSize(12).text(`${spec.title} (continued)`, left, 30);
        headerY = drawHead(52);
        y = headerY;
      }

      if (rowIndex % 2 === 1) doc.rect(left, y - 3.5, pageWidth, 14).fill(STRIPE);

      spec.columns.forEach((column, index) => {
        const value = row[index];
        const text =
          value === null || value === undefined ? "" : column.money ? money(value) : String(value);
        cell(text, index, y, column.money || index === 0 ? INK : BODY);
      });

      y += 14;
    });

    if (spec.rows.length === 0) {
      doc.fillColor(MUTED).font("Helvetica").fontSize(9).text("Nothing to export yet.", left, y);
      y += 18;
    }

    // ── footnote on the last page
    if (spec.footnote) {
      doc
        .fillColor(MUTED)
        .font("Helvetica")
        .fontSize(7)
        .text(spec.footnote, left, Math.min(y + 12, bottom + 6), { width: pageWidth });
    }

    // ── page numbers
    const range = doc.bufferedPageRange();
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0; // writing into the margin must not spawn a page
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      doc
        .fillColor(MUTED)
        .font("Helvetica")
        .fontSize(6.5)
        .text(
          `Jeramoyie  |  page ${i - range.start + 1} of ${range.count}`,
          left,
          doc.page.height - 28,
          { width: pageWidth, align: "right", lineBreak: false },
        );
    }
    doc.page.margins.bottom = bottomMargin;

    doc.end();
  });
}

export function tableFilename(prefix: string, when = new Date()): string {
  return `${prefix}-${when.toISOString().slice(0, 10)}.pdf`;
}
