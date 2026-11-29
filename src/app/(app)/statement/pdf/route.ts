import { requirePaidMember } from "@/lib/auth";
import { buildStatementPdf } from "@/lib/statement-pdf";
import { statementDataFor, statementFilename } from "@/lib/services/statement";

export const dynamic = "force-dynamic";

export async function GET() {
  const member = await requirePaidMember();
  const data = await statementDataFor(member.id);
  if (!data) return new Response("Member not found", { status: 404 });

  const pdf = await buildStatementPdf(data);

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${statementFilename(data.member.name)}"`,
      "Content-Length": String(pdf.length),
      "Cache-Control": "no-store",
    },
  });
}
