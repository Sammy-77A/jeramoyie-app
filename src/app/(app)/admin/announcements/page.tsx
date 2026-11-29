import { desc } from "drizzle-orm";
import { db } from "@/db";
import { announcements } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { Card, Empty, PageHeader, Table } from "@/components/ui";
import { AnnouncementForm } from "./form";

export const metadata = { title: "Announcements" };

const PRIORITY_TONE: Record<string, string> = {
  normal: "border-line bg-canvas text-muted",
  important: "border-accent-600/40 bg-accent-600/10 text-accent-600",
  urgent: "border-accent-600 bg-accent-600 text-white",
};

export default async function AdminAnnouncementsPage() {
  await requireAdmin();
  const rows = await db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(30);

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        title="Announcements"
        subtitle="Shown on every member's dashboard the moment you post."
      />

      <Card title="New announcement" subtitle="Two or three sentences is usually enough.">
        <AnnouncementForm />
      </Card>

      <Card title="Recent" subtitle={rows.length === 0 ? undefined : `${rows.length} posted`}>
        {rows.length === 0 ? (
          <Empty>No announcements yet. The first one you post appears here and on every dashboard.</Empty>
        ) : (
          <Table head={["When", "Priority", "Title", "Message"]}>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="py-2 pr-4 text-body">
                  {new Date(a.createdAt).toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric" })}
                </td>
                <td className="py-2 pr-4">
                  <span
                    className={`border px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-[0.16em] ${
                      PRIORITY_TONE[a.priority] ?? PRIORITY_TONE.normal
                    }`}
                  >
                    {a.priority}
                  </span>
                </td>
                <td className="py-2 pr-4 font-medium text-ink">{a.title}</td>
                <td className="py-2 text-body">{a.message}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
