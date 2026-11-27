import Link from "next/link";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { signOutAction } from "@/app/(app)/actions";
import { initiateRegistrationFee } from "@/lib/services/payments";
import { collectionsAvailable, getPaymentProvider } from "@/lib/payments";
import { messageOf } from "@/lib/errors";
import { formatKes } from "@/lib/money";
import { Alert, buttonClass, buttonOutlineClass } from "@/components/ui";

export const metadata = { title: "Membership pending" };

const FEE = Number(process.env.MPESA_REG_FEE ?? 200);

async function payFeeAction() {
  "use server";
  const member = await requireMember();

  let failure: string | null = null;
  try {
    await initiateRegistrationFee(member);
  } catch (error) {
    failure = messageOf(error, "Could not start the fee payment");
  }

  if (failure) redirect(`/pending?error=${encodeURIComponent(failure)}`);
  redirect("/pending?sent=1");
}

export default async function PendingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string }>;
}) {
  const member = await requireMember();
  const params = await searchParams;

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

  const online = collectionsAvailable();

  return (
    <div className="mx-auto max-w-lg py-12">
      <p className="jm-eyebrow">One step left</p>
      <h1 className="jm-display mt-3 text-3xl">Membership not active yet</h1>
      <p className="mt-3 text-sm text-body">
        You are signed in as <span className="font-semibold text-ink">{member.name}</span> ({member.phone}).
      </p>

      {params.error ? (
        <div className="mt-6">
          <Alert tone="error">{params.error}</Alert>
        </div>
      ) : null}
      {params.sent ? (
        <div className="mt-6">
          <Alert tone="success">
            Request sent. Approve the {getPaymentProvider().label} prompt on your phone, then reload this page.
          </Alert>
        </div>
      ) : null}

      <div className="jm-block mt-6">
        <div className="border-b border-line px-6 py-4">
          <p className="jm-label">Registration fee</p>
          <p className="jm-numeric mt-2 text-3xl font-light text-ink">{formatKes(FEE)}</p>
          <p className="mt-1 text-xs text-muted">
            One payment, for life. It unlocks savings, loans and welfare.
          </p>
        </div>
        <div className="px-6 py-5">
          {online ? (
            <form action={payFeeAction}>
              <button type="submit" className={buttonClass}>
                Pay {formatKes(FEE)} with {getPaymentProvider().label.includes("PayHero") ? "M-Pesa" : getPaymentProvider().label}
              </button>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                A prompt appears on {member.phone}. Once M-Pesa confirms, this page unlocks by itself.
              </p>
            </form>
          ) : (
            <div>
              <p className="text-sm leading-relaxed text-body">
                Online collection is switched off, so the fee is paid at the meeting. An office bearer
                records it under Admin → Members and your account unlocks immediately.
              </p>
              <p className="mt-3 text-xs text-muted">
                Quote your phone number so the treasurer can find you: {member.phone}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="jm-block mt-6 px-6 py-5">
        <p className="text-sm font-semibold text-ink">Already paid at a meeting?</p>
        <p className="mt-1 text-sm leading-relaxed text-body">
          Ask the treasurer to mark it received — that is instant, and this page will show your
          dashboard instead.
        </p>
        <form action={signOutAction} className="mt-4">
          <button type="submit" className={buttonOutlineClass}>
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
