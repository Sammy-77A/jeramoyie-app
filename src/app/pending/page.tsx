import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { signOutAction } from "@/app/(app)/actions";

export const metadata = { title: "Membership pending" };

export default async function PendingPage() {
  const member = await requireMember();

  if (member.paid) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-xl font-bold text-gray-900">You are all set</h1>
        <p className="mt-2 text-sm text-gray-600">Your membership is active.</p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Go to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-16">
      <h1 className="text-xl font-bold text-gray-900">Your membership is not active yet</h1>
      <p className="mt-2 text-sm text-gray-600">
        You are signed in as <span className="font-medium text-gray-900">{member.name}</span> ({member.phone}).
      </p>

      <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-semibold">One step left</p>
        <p className="mt-1">
          The registration fee has not been recorded for this account, so savings, loans and welfare stay
          locked. Pay at the meeting, or ask an office bearer to mark it received under
          <span className="font-medium"> Admin → Members</span>.
        </p>
      </div>

      <div className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
        <p className="text-sm font-semibold text-gray-900">Already an office bearer?</p>
        <p className="mt-1 text-sm text-gray-600">
          If you registered a second account by mistake, sign out and use your office account instead —
          you can then mark this one paid.
        </p>
        <form action={signOutAction} className="mt-3">
          <button
            type="submit"
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-800 transition hover:border-brand-500 hover:text-brand-700"
          >
            Sign out
          </button>
        </form>
      </div>

      <p className="mt-6 text-xs text-gray-500">
        Signed in with the wrong number? Sign out and use{" "}
        <Link href="/login" className="font-medium text-brand-700 hover:underline">another account</Link>.
      </p>
    </div>
  );
}
