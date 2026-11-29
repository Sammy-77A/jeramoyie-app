import "server-only";
import PDFDocument from "pdfkit";

export type StatementData = {
  member: { name: string; phone: string; nationalId: string; role: string; joinedDate: string };
  held: { normalSavings: number; tableBanking: number; welfare: number };
  loansOutstanding: number;
  borrowingLimit: number;
  loans: Array<{
    requestedAt: string | Date | null;
    book: string;
    amount: number;
    repaid: number;
    balance: number;
    dueOn: string | Date | null;
    status: string;
  }>;
  savings: Array<{
    date: string | Date | null;
    type: string;
    amount: number;
    balance: number;
    description: string | null;
  }>;
  shares: Array<{ date: string | Date | null; amount: number }>;
  weekly: Array<{ week: number; year: number; amount: number; status: string }>;
  meetings: { present: number; late: number; absent: number; excused: number };
  issued: Date;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const day = (value: string | Date | null | undefined) => {
  if (!value) return "—";
  const d = new Date(value);
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

const kes = (value: number) =>
  `KSh ${value.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * The same statement a member sees on screen, laid out for A4. Written with the
 * standard fonts so nothing has to be shipped or embedded.
 */
export function buildStatementPdf(data: StatementData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const left = doc.page.margins.left;
    const CRIMSON = "#9f1321";
    const INK = "#16181c";
    const BODY = "#4c5158";
    const MUTED = "#8b9097";

    const cell = (
      text: string,
      x: number,
      y: number,
      width: number,
      align: "left" | "right",
      colour: string,
      size = 8,
    ) => {
      doc
        .fillColor(colour)
        .font("Helvetica")
        .fontSize(size)
        .text(text, x, y, { width: width - 5, align, lineBreak: false, ellipsis: true });
    };

    const rule = (y: number) => {
      doc.moveTo(left, y).lineTo(left + pageWidth, y).lineWidth(0.6).strokeColor("#dedbd5").stroke();
    };

    // ── masthead
    doc.rect(left, 48, 26, 26).fill(CRIMSON);
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(13).text("J", left + 9, 55);
    doc.fillColor(INK).font("Helvetica-Bold").fontSize(12).text("Jeramoyie", left + 36, 50);
    doc
      .fillColor(MUTED)
      .font("Helvetica")
      .fontSize(7)
      .text("SAVINGS & CREDIT", left + 36, 65, { characterSpacing: 1.6 });

    doc
      .fillColor(MUTED)
      .fontSize(7)
      .text("MEMBER STATEMENT", left, 92, { characterSpacing: 1.6 });
    doc.fillColor(INK).font("Helvetica").fontSize(20).text(data.member.name, left, 104);
    doc
      .fillColor(BODY)
      .fontSize(9)
      .text(
        `${data.member.phone}  |  ID ${data.member.nationalId}  |  ${data.member.role}  |  joined ${day(data.member.joinedDate)}`,
        left,
        130,
      );
    doc.fillColor(MUTED).fontSize(8).text(`Issued ${day(data.issued)}`, left, 130, { align: "right", width: pageWidth });

    rule(150);

    // ── balances
    const held = data.held.normalSavings + data.held.tableBanking + data.held.welfare;
    const cells: Array<[string, string, string]> = [
      ["Normal savings", kes(data.held.normalSavings), "Withdrawable with notice"],
      ["Table banking", kes(data.held.tableBanking), "Share capital"],
      ["Welfare", kes(data.held.welfare), "Bereavement & emergencies"],
      ["Loans outstanding", kes(data.loansOutstanding), "Repayable to the group"],
    ];
    const cellWidth = pageWidth / cells.length;
    cells.forEach(([label, value, note], index) => {
      const x = left + index * cellWidth;
      doc.fillColor(MUTED).font("Helvetica").fontSize(6.5).text(label.toUpperCase(), x, 164, { characterSpacing: 1.2 });
      doc.fillColor(INK).font("Helvetica").fontSize(12).text(value, x, 176, { width: cellWidth - 12 });
      doc.fillColor(MUTED).fontSize(6.5).text(note, x, 193, { width: cellWidth - 12 });
    });

    rule(212);

    doc.fillColor(MUTED).fontSize(6.5).text("POSITION", left, 224, { characterSpacing: 1.2 });
    doc.fillColor(BODY).fontSize(9).text("Held with the group", left, 238);
    doc.fillColor(INK).fontSize(12).text(kes(held), left, 250);
    doc.fillColor(BODY).fontSize(9).text("Net position after loans", left + cellWidth * 2, 238);
    doc.fillColor(INK).fontSize(12).text(kes(held - data.loansOutstanding), left + cellWidth * 2, 250);
    doc
      .fillColor(BODY)
      .fontSize(9)
      .text("Meetings attended", left + cellWidth * 3, 238);
    doc
      .fillColor(INK)
      .fontSize(12)
      .text(`${data.meetings.present + data.meetings.late}`, left + cellWidth * 3, 250);
    doc
      .fillColor(MUTED)
      .fontSize(6.5)
      .text(
        `${data.meetings.absent} absent  |  ${data.meetings.excused} excused`,
        left + cellWidth * 3,
        266,
        { width: cellWidth },
      );
    doc
      .fillColor(MUTED)
      .fontSize(6.5)
      .text(`Borrowing limit ${kes(data.borrowingLimit)}`, left, 266);

    // ── loans
    let y = 292;
    const header = (title: string) => {
      doc.fillColor(INK).font("Helvetica-Bold").fontSize(11).text(title, left, y);
      y += 16;
      doc.fillColor(MUTED).font("Helvetica").fontSize(6.5);
      rule(y);
      y += 5;
    };

    header("Loans");

    if (data.loans.length === 0) {
      doc.fillColor(BODY).fontSize(9).text("No loans on record.", left, y);
      y += 20;
    } else {
      const cols = [72, 66, 76, 72, 76, 64, 73];
      const heads = ["APPLIED", "BOOK", "AMOUNT", "REPAID", "BALANCE", "DUE ON", "STATUS"];
      let x = left;
      heads.forEach((h, i) => {
        cell(h, x, y, cols[i], i >= 2 && i <= 4 ? "right" : "left", MUTED, 6);
        x += cols[i];
      });
      y += 12;
      data.loans.forEach((loan, index) => {
        if (index % 2 === 1) doc.rect(left, y - 3, pageWidth, 15).fill("#faf9f7");
        x = left;
        const values: Array<[string, "left" | "right", string]> = [
          [day(loan.requestedAt), "left", BODY],
          [loan.book, "left", BODY],
          [kes(loan.amount), "right", BODY],
          [kes(loan.repaid), "right", BODY],
          [kes(loan.balance), "right", INK],
          [day(loan.dueOn), "left", BODY],
          [loan.status, "left", BODY],
        ];
        values.forEach(([text, align, colour], i) => {
          cell(text, x, y, cols[i], align, colour);
          x += cols[i];
        });
        y += 15;
      });
      y += 8;
    }

    // ── savings activity
    if (y > 640) {
      doc.addPage();
      y = 60;
    }
    header("Savings activity");
    if (data.savings.length === 0) {
      doc.fillColor(BODY).fontSize(9).text("Nothing recorded yet.", left, y);
      y += 18;
    } else {
      const cols = [78, 52, 84, 84, 200];
      let x = left;
      ["DATE", "TYPE", "AMOUNT", "BALANCE", "NOTE"].forEach((h, i) => {
        cell(h, x, y, cols[i], i === 2 || i === 3 ? "right" : "left", MUTED, 6);
        x += cols[i];
      });
      y += 12;
      data.savings.slice(0, 18).forEach((row, index) => {
        if (index % 2 === 1) doc.rect(left, y - 3, pageWidth, 14).fill("#faf9f7");
        x = left;
        const values: Array<[string, string, "left" | "right"]> = [
          [day(row.date), BODY, "left"],
          [row.type, BODY, "left"],
          [kes(row.amount), row.type === "deposit" ? "#0f6b5c" : CRIMSON, "right"],
          [kes(row.balance), BODY, "right"],
          [row.description ?? "—", MUTED, "left"],
        ];
        values.forEach(([text, colour, align], i) => {
          cell(text, x, y, cols[i], align, colour);
          x += cols[i];
        });
        y += 14;
      });
      y += 8;
    }

    // ── shares and weekly
    if (y > 640) {
      doc.addPage();
      y = 60;
    }
    header("Shares and weekly contributions");
    const half = pageWidth / 2;

    doc.fillColor(MUTED).fontSize(6.5).text("TABLE BANKING SHARES", left, y, { characterSpacing: 1.1 });
    doc.fillColor(MUTED).fontSize(6.5).text("WEEKLY CONTRIBUTIONS", left + half, y, { characterSpacing: 1.1 });
    y += 12;

    let shareY = y;
    if (data.shares.length === 0) {
      doc.fillColor(BODY).fontSize(8).text("Nothing recorded.", left, shareY);
    } else {
      data.shares.forEach((row) => {
        cell(day(row.date), left, shareY, half - 110, "left", BODY);
        cell(kes(row.amount), left + 80, shareY, half - 92, "right", INK);
        shareY += 13;
      });
    }

    let weekY = y;
    if (data.weekly.length === 0) {
      doc.fillColor(BODY).fontSize(8).text("Nothing recorded.", left + half, weekY);
    } else {
      data.weekly.slice(0, 10).forEach((row) => {
        cell(`Week ${row.week} / ${row.year}`, left + half, weekY, 110, "left", BODY);
        cell(kes(row.amount), left + half + 105, weekY, 110, "right", INK);
        cell(row.status.toUpperCase(), left + half + 222, weekY + 1, 60, "right", row.status === "paid" ? "#0f6b5c" : MUTED, 7);
        weekY += 13;
      });
    }

    // ── footer note
    const noteY = Math.max(shareY, weekY) + 18;
    doc
      .fillColor(MUTED)
      .fontSize(7.5)
      .text(
        `Generated by Jeramoyie for ${data.member.name}. Figures reflect the records held by the office on ${day(
          data.issued,
        )} and are not a demand for payment. Ask an office bearer to correct anything that looks wrong.`,
        left,
        Math.min(noteY, doc.page.height - 90),
        { width: pageWidth, lineGap: 2 },
      );

    doc.end();
  });
}
