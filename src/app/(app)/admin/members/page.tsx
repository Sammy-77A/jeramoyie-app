import { redirect } from "next/navigation";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { members, sessions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { hashPassword, passwordProblems } from "@/lib/password";
import { emailSchema } from "@/lib/validation";
import { logAdminAction } from "@/lib/services/audit";
import { getAllSummaries } from "@/lib/finance-summary";
import { formatKes } from "@/lib/money";
import { Alert, Card, PageHeader, Status, Table, buttonOutlineClass, buttonClass, inputClass, labelClass } from "@/components/ui";

export const metadata = { title: "Members" };

async function updateMember(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const action = String(formData.get("action"));

  if (action === "mark-paid") {
    await db.update(members).set({ paid: true, updatedAt: new Date() }).where(eq(members.id, id));
    await logAdminAction(admin.id, "Member marked paid", `member=${id}`);
  } else if (action === "mark-unpaid") {
    await db.update(members).set({ paid: false, updatedAt: new Date() }).where(eq(members.id, id));
    await logAdminAction(admin.id, "Member marked unpaid", `member=${id}`);
  } else if (action === "suspend") {
    await db.update(members).set({ status: "suspended", updatedAt: new Date() }).where(eq(members.id, id));
    await logAdminAction(admin.id, "Member suspended", `member=${id}`);
  } else if (action === "activate") {
    await db.update(members).set({ status: "active", updatedAt: new Date() }).where(eq(members.id, id));
    await logAdminAction(admin.id, "Member reactivated", `member=${id}`);
  }

  redirect("/admin/members");
}

async function searchMembers(formData: FormData) {
  "use server";
  const q = String(formData.get("q") ?? "").trim();
  redirect(q ? `/admin/members?q=${encodeURIComponent(q)}` : "/admin/members");
}

/** Office fallback for members who would rather give their address at a meeting. */
async function setMemberEmail(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const raw = String(formData.get("email") ?? "").trim();

  if (raw === "") {
    await db.update(members).set({ email: null, updatedAt: new Date() }).where(eq(members.id, id));
    await logAdminAction(admin.id, "Member email cleared", `member=${id}`);
    redirect("/admin/members?emailSet=1");
  }

  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) {
    redirect(`/admin/members?emailError=${encodeURIComponent("Enter a valid email address")}`);
  }

  const email = String(parsed.data).toLowerCase();
  const clash = await db.select({ id: members.id }).from(members).where(eq(members.email, email)).limit(1);
  if (clash[0] && clash[0].id !== id) {
    redirect(`/admin/members?emailError=${encodeURIComponent("That address is already on another member")}`);
  }

  await db.update(members).set({ email, updatedAt: new Date() }).where(eq(members.id, id));
  await logAdminAction(admin.id, "Member email set", `member=${id}`);
  redirect("/admin/members?emailSet=1");
}

/**
 * Office fallback for members with no email: set a password they can be told at
 * the meeting. Every live session for that member is dropped.
 */
async function setMemberPassword(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const password = String(formData.get("password") ?? "");

  const problems = passwordProblems(password);
  if (problems.length > 0) {
    redirect(`/admin/members?passwordError=${encodeURIComponent(`Use a password with ${problems.join(", ")}.`)}`);
  }

  await db
    .update(members)
    .set({ passwordHash: await hashPassword(password), updatedAt: new Date() })
    .where(eq(members.id, id));
  await db.delete(sessions).where(and(eq(sessions.userId, id), eq(sessions.userType, "member")));
  await logAdminAction(admin.id, "Member password reset by office", `member=${id}`);

  redirect("/admin/members?passwordSet=1");
}

export default async function AdminMembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; passwordSet?: string; passwordError?: string; emailSet?: string; emailError?: string }>;
}) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const { q } = params;

  const rows = await db.select().from(members).orderBy(desc(members.createdAt));
  const summaries = new Map((await getAllSummaries()).map((s) => [s.memberId, s]));
  const filtered = q
    ? rows.filter(
        (m) =>
          m.name.toLowerCase().includes(q.toLowerCase()) ||
          m.phone.includes(q) ||
          m.nationalId.includes(q),
      )
    : rows;

  return (
    <div className="space-y-6">
      <PageHeader compact title="Members" subtitle={`${rows.length} registered · role: ${admin.role}`} />

      <Card title="Find a member">
        <form action={searchMembers} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[16rem] flex-1">
            <label className={labelClass} htmlFor="q">Name, phone or national ID</label>
            <input id="q" name="q" defaultValue={q ?? ""} className={inputClass} />
          </div>
          <button type="submit" className={buttonOutlineClass}>Search</button>
        </form>
      </Card>

      <Card title="Register" subtitle="Paid-up status gates savings, loans and welfare.">
        <Table
          head={[
            "Member",
            "Phone",
            { label: "Savings", align: "right" },
            { label: "Shares", align: "right" },
            { label: "Loans", align: "right" },
            "Status",
            { label: "Actions", align: "right" },
          ]}
        >
          {filtered.map((m) => {
            const s = summaries.get(m.id);
            return (
              <tr key={m.id}>
                <td className="py-2 pr-4">
                  <Link href={`/admin/members/${m.id}`} className="font-medium text-ink hover:text-accent-600 hover:underline">
                    {m.name}
                  </Link>
                  <p className="text-xs text-muted">
                    {m.role} · joined {m.joinedDate}
                  </p>
                </td>
                <td className="py-2 pr-4 text-body">
                  <p>{m.phone}</p>
                  <p className="jm-numeric text-xs text-muted">ID {m.nationalId}</p>
                </td>
                <td className="jm-numeric py-2 pr-4 text-right text-body">{formatKes(s?.normalSavingsBalance ?? 0)}</td>
                <td className="jm-numeric py-2 pr-4 text-right text-body">{formatKes(s?.tableBankingBalance ?? 0)}</td>
                <td className="jm-numeric py-2 pr-4 text-right text-body">{formatKes(s?.totalLoanOutstanding ?? 0)}</td>
                <td className="py-2 pr-4">
                  <div className="flex flex-wrap gap-1">
                    <Status value={m.status} />
                    <Status value={m.paid ? "paid" : "pending"} />
                  </div>
                </td>
                <td className="py-2">
                  <div className="flex justify-end gap-3">
                    <form action={updateMember}>
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="action" value={m.paid ? "mark-unpaid" : "mark-paid"} />
                      <button className="whitespace-nowrap text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-ink underline-offset-4 hover:text-accent-600 hover:underline">
                        {m.paid ? "Mark unpaid" : "Mark paid"}
                      </button>
                    </form>
                    <form action={updateMember}>
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="action" value={m.status === "suspended" ? "activate" : "suspend"} />
                      <button className="whitespace-nowrap text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-accent-600 underline-offset-4 hover:underline">
                        {m.status === "suspended" ? "Reactivate" : "Suspend"}
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      </Card>

      <Card
        title="Set contact email"
        subtitle="Give a member an inbox for resets, receipts and reminders. Empty the field to remove it."
      >
        {params.emailSet ? (
          <div className="mb-4">
            <Alert tone="success">Email saved.</Alert>
          </div>
        ) : null}
        {params.emailError ? (
          <div className="mb-4">
            <Alert tone="error">{params.emailError}</Alert>
          </div>
        ) : null}
        <form action={setMemberEmail} className="grid gap-3 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
          <div>
            <label className={labelClass} htmlFor="emailMember">
              Member
            </label>
            <select id="emailMember" name="id" className={inputClass} required>
              {rows.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.phone}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="memberEmail">
              Email address
            </label>
            <input
              id="memberEmail"
              name="email"
              type="email"
              className={inputClass}
              placeholder="name@example.com"
            />
          </div>
          <button type="submit" className={buttonClass}>
            Save email
          </button>
        </form>
      </Card>

      <Card
        title="Set a member password"
        subtitle="For members with no email on file. Tell them the password at the meeting; every open session is signed out."
      >
        {params.passwordSet ? (
          <div className="mb-4">
            <Alert tone="success">Password changed and sessions cleared.</Alert>
          </div>
        ) : null}
        {params.passwordError ? (
          <div className="mb-4">
            <Alert tone="error">{params.passwordError}</Alert>
          </div>
        ) : null}
        <form action={setMemberPassword} className="grid gap-3 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
          <div>
            <label className={labelClass} htmlFor="passwordMember">
              Member
            </label>
            <select id="passwordMember" name="id" className={inputClass} required>
              {rows.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.phone}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="memberPassword">
              New password
            </label>
            <input
              id="memberPassword"
              name="password"
              type="text"
              required
              minLength={8}
              className={inputClass}
              placeholder="at least 8 characters"
            />
          </div>
          <button type="submit" className={buttonClass}>
            Set password
          </button>
        </form>
      </Card>
    </div>
  );
}
