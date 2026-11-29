import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { requireMember } from "@/lib/auth";
import { sendEmail } from "@/lib/notify";
import { hashPassword, verifyPassword, passwordProblems } from "@/lib/password";
import { amountSchema, formToObject, emailSchema, loginSchema } from "@/lib/validation";
import { Alert, buttonClass, Card, inputClass, labelClass, PageHeader, linkClass } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { readTheme } from "@/lib/theme-server";

export const metadata = { title: "Profile" };

async function preferenceAction(formData: FormData) {
  "use server";
  const member = await requireMember();
  const data = formToObject(formData);
  const payout = data.payoutPreference;
  if (!["mpesa", "cash", "savings"].includes(payout)) redirect("/profile?error=Choose a valid payout method");

  await db
    .update(members)
    .set({ payoutPreference: payout as "mpesa" | "cash" | "savings", updatedAt: new Date() })
    .where(eq(members.id, member.id));
  redirect("/profile?ok=preference");
}

async function emailAction(formData: FormData) {
  "use server";
  const member = await requireMember();
  const raw = String(formData.get("email") ?? "").trim();

  if (raw === "") {
    await db.update(members).set({ email: null, updatedAt: new Date() }).where(eq(members.id, member.id));
    redirect("/profile?ok=email");
  }

  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) redirect("/profile?error=Enter a valid email address");

  const email = String(parsed.data).toLowerCase();
  const clash = await db.select({ id: members.id }).from(members).where(eq(members.email, email)).limit(1);
  if (clash[0] && clash[0].id !== member.id) {
    redirect("/profile?error=That address is already on another member's account");
  }

  await db.update(members).set({ email, updatedAt: new Date() }).where(eq(members.id, member.id));

  // Tell the new address it is now the notification inbox for this account.
  await sendEmail({
    to: email,
    subject: "Jeramoyie email added",
    text: `Hi ${member.name.split(" ")[0]},

This address is now the notification inbox for your Jeramoyie account. Password resets, payment receipts and weekly reminders will arrive here.

If this was not you, tell an office bearer.`,
  }).catch(() => undefined);

  redirect("/profile?ok=email");
}

async function passwordAction(formData: FormData) {
  "use server";
  const member = await requireMember();
  const data = formToObject(formData);

  const current = data.currentPassword ?? "";
  const next = data.newPassword ?? "";
  const confirm = data.confirmPassword ?? "";

  if (!(await verifyPassword(current, member.passwordHash))) {
    redirect("/profile?error=Your current password is not correct");
  }
  if (next !== confirm) redirect("/profile?error=The new passwords do not match");

  const problems = passwordProblems(next);
  if (problems.length) {
    redirect(`/profile?error=${encodeURIComponent(`New password needs ${problems.join(", ")}`)}`);
  }

  await db
    .update(members)
    .set({ passwordHash: await hashPassword(next), updatedAt: new Date() })
    .where(eq(members.id, member.id));
  redirect("/profile?ok=password");
}

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const member = await requireMember();
  const params = await searchParams;
  const theme = await readTheme();

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" subtitle="Your details and how you prefer to be paid." />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.ok === "password" ? <p className="rounded-none bg-accent-50 px-4 py-3 text-sm text-ink">Password updated.</p> : null}
      {params.ok === "preference" ? <p className="rounded-none bg-accent-50 px-4 py-3 text-sm text-ink">Payout preference saved.</p> : null}
      {params.ok === "email" ? <p className="rounded-none bg-accent-50 px-4 py-3 text-sm text-ink">Email saved. Notifications will now reach you there.</p> : null}

      <Card title="Details">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">Name</dt><dd className="font-medium text-ink">{member.name}</dd></div>
          <div><dt className="text-muted">Phone</dt><dd className="font-medium text-ink">{member.phone}</dd></div>
          <div><dt className="text-muted">Email</dt><dd className="font-medium text-ink">{member.email ?? "—"}</dd></div>
          <div><dt className="text-muted">National ID</dt><dd className="font-medium text-ink">{member.nationalId}</dd></div>
          <div><dt className="text-muted">Role</dt><dd className="font-medium text-ink">{member.role}</dd></div>
          <div><dt className="text-muted">Joined</dt><dd className="font-medium text-ink">{member.joinedDate}</dd></div>
        </dl>
      </Card>

      <Card
        title="Appearance"
        subtitle="System follows your device and stays the default until you pick one of the others."
      >
        <ThemeToggle mode={theme} variant="inline" />
      </Card>

      <Card title="Email for notifications" subtitle="Used for password resets, payment receipts and weekly reminders.">
        <form action={emailAction} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[16rem] flex-1">
            <label className={labelClass} htmlFor="email">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              defaultValue={member.email ?? ""}
              placeholder="you@example.com"
              className={inputClass}
              autoComplete="email"
            />
          </div>
          <button type="submit" className={buttonClass}>
            Save
          </button>
        </form>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Leave it empty to stop email and keep notifications only here in the app.
        </p>
      </Card>

      <Card title="Payout preference" subtitle="How dividends and welfare payments reach you.">
        <form action={preferenceAction} className="flex flex-wrap items-end gap-3">
          <div>
            <label className={labelClass} htmlFor="payoutPreference">Method</label>
            <select
              id="payoutPreference"
              name="payoutPreference"
              defaultValue={member.payoutPreference}
              className={inputClass}
            >
              <option value="mpesa">M-Pesa</option>
              <option value="cash">Cash at meeting</option>
              <option value="savings">Reinvest into savings</option>
            </select>
          </div>
          <button type="submit" className={buttonClass}>Save</button>
        </form>
      </Card>

      <Card title="The rules of the group" subtitle="The constitution, with the figures the system applies.">
        <p className="text-sm leading-relaxed text-body">
          Loan limits, welfare cover and how the group is governed. It is the same document the committee works
          from, and it can be printed for the record.
        </p>
        <p className="mt-3">
          <Link href="/constitution" className={linkClass}>
            Read the constitution →
          </Link>
        </p>
      </Card>

      <Card title="Change password">
        <form action={passwordAction} className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="currentPassword">Current password</label>
            <input id="currentPassword" name="currentPassword" type="password" required className={inputClass} autoComplete="current-password" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="newPassword">New password</label>
              <input id="newPassword" name="newPassword" type="password" required className={inputClass} autoComplete="new-password" />
            </div>
            <div>
              <label className={labelClass} htmlFor="confirmPassword">Confirm</label>
              <input id="confirmPassword" name="confirmPassword" type="password" required className={inputClass} autoComplete="new-password" />
            </div>
          </div>
          <button type="submit" className={buttonClass}>Update password</button>
        </form>
      </Card>
    </div>
  );
}
