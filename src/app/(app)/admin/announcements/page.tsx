import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { announcements } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/services/audit";
import { formToObject } from "@/lib/validation";
import { Alert, buttonClass, Card, inputClass, labelClass, PageHeader, Status, Table } from "@/components/ui";

export const metadata = { title: "Announcements" };

async function createAnnouncement(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const data = formToObject(formData);

  const title = (data.title ?? "").trim();
  const message = (data.message ?? "").trim();
  if (title.length < 3 || message.length < 3) {
    redirect("/admin/announcements?error=Add a title and a message");
  }

  await db.insert(announcements).values({
    adminId: admin.id,
    title,
    message,
    priority: (["normal", "important", "urgent"].includes(data.priority) ? data.priority : "normal") as
      | "normal"
      | "important"
      | "urgent",
  });
  await logAdminAction(admin.id, "Announcement posted", title);
  redirect("/admin/announcements?ok=1");
}

export default async function AdminAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const rows = await db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(30);

  return (
    <div className="space-y-6">
      <PageHeader compact title="Announcements" subtitle="Shown on every member's dashboard." />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.ok ? <Alert tone="success">Announcement posted.</Alert> : null}

      <Card title="New announcement">
        <form action={createAnnouncement} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <div>
              <label className={labelClass} htmlFor="title">Title</label>
              <input id="title" name="title" required className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="priority">Priority</label>
              <select id="priority" name="priority" className={inputClass} defaultValue="normal">
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="message">Message</label>
            <textarea id="message" name="message" rows={4} required className={inputClass} />
          </div>
          <button type="submit" className={buttonClass}>Post</button>
        </form>
      </Card>

      <Card title="Recent">
        <Table head={["When", "Priority", "Title", "Message"]}>
          {rows.map((a) => (
            <tr key={a.id}>
              <td className="py-2 pr-4 text-body">{new Date(a.createdAt).toLocaleDateString("en-KE")}</td>
              <td className="py-2 pr-4"><Status value={a.priority === "normal" ? "approved" : a.priority === "urgent" ? "failed" : "pending"} /></td>
              <td className="py-2 pr-4 font-medium text-ink">{a.title}</td>
              <td className="py-2 text-body">{a.message}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
