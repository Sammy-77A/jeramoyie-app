import Link from "next/link";
import { requireMember } from "@/lib/auth";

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
      <h1 className="text-xl font-bold text-gray-900">Finish your registration</h1>
      <p className="mt-2 text-sm text-gray-600">
        Welcome, {member.name.split(" ")[0]}. Your account exists but the registration fee has not been
        confirmed yet.
      </p>
      <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-semibold">Next step</p>
        <p className="mt-1">
          Pay the membership fee with M-Pesa, or speak to the treasurer if you already paid at a meeting.
          Your savings and loan pages unlock as soon as the office marks it received.
        </p>
      </div>
      <Link href="/" className="mt-6 inline-block text-sm font-medium text-brand-700 hover:underline">
        Back to home
      </Link>
    </div>
  );
}
