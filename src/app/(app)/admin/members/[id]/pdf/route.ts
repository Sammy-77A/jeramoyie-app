import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { buildStatementPdf } from "@/lib/statement-pdf";
import { statementDataFor, statementFilename } from "@/lib/services/statement";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const memberId = Number(id);
  if (!Number.isFinite(memberId)) notFound();

  const data = await statementDataFor(memberId);
  if (!data) notFound();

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
