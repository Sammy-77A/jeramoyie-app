import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { signOutAction } from "@/app/(app)/actions";
import { Alert, buttonOutlineClass } from "@/components/ui";

export const metadata = { title: "Membership pending" };

export default async function PendingPage() {
  const member = await requireMember();

  if (member.paid) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="jm-eyebrow">Active membership</p>
        <h1 className="jm-display mt-3 text-3xl">You are all set</h1>
        <p className="mt-2 text-sm text-body">Your membership is active.</p>
        <Link href="/dashboard" className={`${buttonOutlineClass} mt-6`}>
          Go to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg py-12">
      <p className="jm-eyebrow">One step left</p>
      <h1 className="jm-display mt-3 text-3xl">Membership not active yet</h1>
      <p className="mt-3 text-sm text-body">
        You are signed in as <span className="font-semibold text-ink">{member.name}</span> ({member.phone}).
      </p>

      <div className="mt-6">
        <Alert tone="warning">
          The registration fee has not been recorded for this account, so savings, loans and welfare stay
          locked. Pay at the meeting, or ask an office bearer to mark it received under{" "}
          <span className="font-semibold">Admin → Members</span>.
        </Alert>
      </div>

      <div className="jm-block mt-6 px-6 py-5">
        <p className="text-sm font-semibold text-ink">Already an office bearer?</p>
        <p className="mt-1 text-sm leading-relaxed text-body">
          If you registered a second account by mistake, sign out and use your office account instead — you
          can then mark this one paid.
        </p>
        <form action={signOutAction} className="mt-4">
          <button type="submit" className={buttonOutlineClass}>Sign out</button>
        </form>
      </div>

      <p className="mt-6 text-xs text-muted">
        Signed in with the wrong number? Sign out and use{" "}
        <Link href="/login" className="font-semibold text-accent-600 hover:underline">another account</Link>.
      </p>
    </div>
  );
}
