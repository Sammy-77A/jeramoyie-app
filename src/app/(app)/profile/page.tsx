import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { requireMember } from "@/lib/auth";
import { hashPassword, verifyPassword, passwordProblems } from "@/lib/password";
import { amountSchema, formToObject, emailSchema, loginSchema } from "@/lib/validation";
import { Card, PageHeader, buttonClass, inputClass, labelClass } from "@/components/ui";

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

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" subtitle="Your details and how you prefer to be paid." />

      {params.error ? <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{params.error}</p> : null}
      {params.ok === "password" ? <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">Password updated.</p> : null}
      {params.ok === "preference" ? <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">Payout preference saved.</p> : null}

      <Card title="Details">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-gray-500">Name</dt><dd className="font-medium text-gray-900">{member.name}</dd></div>
          <div><dt className="text-gray-500">Phone</dt><dd className="font-medium text-gray-900">{member.phone}</dd></div>
          <div><dt className="text-gray-500">Email</dt><dd className="font-medium text-gray-900">{member.email ?? "—"}</dd></div>
          <div><dt className="text-gray-500">National ID</dt><dd className="font-medium text-gray-900">{member.nationalId}</dd></div>
          <div><dt className="text-gray-500">Role</dt><dd className="font-medium text-gray-900">{member.role}</dd></div>
          <div><dt className="text-gray-500">Joined</dt><dd className="font-medium text-gray-900">{member.joinedDate}</dd></div>
        </dl>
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
