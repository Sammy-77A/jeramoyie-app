import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { adminLogs, members } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { Card, Empty, PageHeader, Table, buttonOutlineClass } from "@/components/ui";

export const metadata = { title: "Audit log" };

const PAGE_SIZE = 50;

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAdmin();
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);

  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(adminLogs);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, pages);

  const rows = await db
    .select({ log: adminLogs, name: members.name })
    .from(adminLogs)
    .leftJoin(members, eq(members.id, adminLogs.memberId))
    .orderBy(desc(adminLogs.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        title="Audit log"
        subtitle={
          total > PAGE_SIZE
            ? `${total} actions · page ${current} of ${pages}`
            : "Every office action that changes money or membership."
        }
      />
      <Card title="Recent actions">
        {rows.length === 0 ? (
          <Empty>Nothing logged yet.</Empty>
        ) : (
          <Table head={["When", "Who", "Action", "Details"]}>
            {rows.map(({ log, name }) => (
              <tr key={log.id}>
                <td className="py-2 pr-4 text-body">{new Date(log.createdAt).toLocaleString("en-KE")}</td>
                <td className="py-2 pr-4 text-body">{name ?? `#${log.memberId}`}</td>
                <td className="py-2 pr-4 text-ink">{log.action}</td>
                <td className="py-2 text-muted">{log.details ?? "—"}</td>
              </tr>
            ))}
          </Table>
        )}
        {pages > 1 ? (
          <div className="mt-4 flex items-center justify-between gap-3">
            {current > 1 ? (
              <Link href={`/admin/audit?page=${current - 1}`} className={buttonOutlineClass}>
                Previous
              </Link>
            ) : (
              <span />
            )}
            <p className="text-xs text-muted">
              Page {current} of {pages}
            </p>
            {current < pages ? (
              <Link href={`/admin/audit?page=${current + 1}`} className={buttonOutlineClass}>
                Next
              </Link>
            ) : (
              <span />
            )}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
