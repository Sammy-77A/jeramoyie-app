import Link from "next/link";
import { resetTokenValid } from "@/lib/services/password-reset";
import { Alert, buttonOutlineClass, linkClass } from "@/components/ui";
import { ResetForm } from "./form";

export const metadata = { title: "Set a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const token = params.token ?? "";
  const valid = await resetTokenValid(token);

  if (!valid) {
    return (
      <>
        <p className="jm-eyebrow">Member access</p>
        <h1 className="jm-display mt-2 text-2xl">Link expired</h1>
        <div className="mt-5">
          <Alert tone="error">
            This reset link has expired or was already used. Request a fresh one — links last 60 minutes.
          </Alert>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/forgot-password" className={buttonOutlineClass}>
            Request a new link
          </Link>
          <Link href="/login" className={linkClass}>
            Sign in
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <p className="jm-eyebrow">Member access</p>
      <h1 className="jm-display mt-2 text-2xl">Set a new password</h1>
      <p className="mt-2 text-sm text-body">
        Choose something you have not used here before. Eight characters or more, with a letter and a number.
      </p>
      <ResetForm token={token} />
    </>
  );
}
