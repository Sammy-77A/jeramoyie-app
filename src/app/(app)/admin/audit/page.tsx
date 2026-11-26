import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { adminLogs, members } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { Card, Empty, PageHeader, Table } from "@/components/ui";

export const metadata = { title: "Audit log" };

export default async function AdminAuditPage() {
  await requireAdmin();

  const rows = await db
    .select({ log: adminLogs, name: members.name })
    .from(adminLogs)
    .leftJoin(members, eq(members.id, adminLogs.memberId))
    .orderBy(desc(adminLogs.createdAt))
    .limit(200);

  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" subtitle="Every office action that changes money or membership." />
      <Card title="Recent actions">
        {rows.length === 0 ? (
          <Empty>Nothing logged yet.</Empty>
        ) : (
          <Table head={["When", "Who", "Action", "Details"]}>
            {rows.map(({ log, name }) => (
              <tr key={log.id}>
                <td className="py-2 pr-4 text-gray-600">{new Date(log.createdAt).toLocaleString("en-KE")}</td>
                <td className="py-2 pr-4 text-gray-700">{name ?? `#${log.memberId}`}</td>
                <td className="py-2 pr-4 text-gray-900">{log.action}</td>
                <td className="py-2 text-gray-500">{log.details ?? "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
