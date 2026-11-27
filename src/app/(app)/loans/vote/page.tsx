import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePaidMember } from "@/lib/auth";
import { approvalThreshold, castDecision, loansAwaitingVote, LOAN_LABELS, type LoanType } from "@/lib/services/loans";
import { messageOf } from "@/lib/errors";
import { formatKes } from "@/lib/money";
import {
  Alert,
  Card,
  Empty,
  Meter,
  PageHeader,
  Stat,
  buttonJadeClass,
  buttonOutlineClass,
  inputClass,
  labelClass,
} from "@/components/ui";

export const metadata = { title: "Loan votes" };

async function voteAction(formData: FormData) {
  "use server";
  const member = await requirePaidMember();
  const loanId = Number(formData.get("loanId"));
  const vote = String(formData.get("vote")) === "reject" ? "reject" : "approve";
  const comment = String(formData.get("comment") ?? "");

  let failure: string | null = null;
  let result: { status: string; votes: number; threshold: number } | null = null;

  try {
    result = await castDecision({ loanId, admin: member, vote, comment });
  } catch (error) {
    failure = messageOf(error, "Could not record your vote");
  }

  if (failure) redirect(`/loans/vote?error=${encodeURIComponent(failure)}`);
  const outcome = result?.status === "approved" ? "approved" : result?.status === "rejected" ? "rejected" : "counted";
  redirect(`/loans/vote?ok=${outcome}`);
}

export default async function LoanVotePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const member = await requirePaidMember();
  const params = await searchParams;

  if (!member.isNative) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <PageHeader title="Loan votes" subtitle="Voting is limited to native members of the group." />
        <Alert tone="info">
          Your account is not a native membership, so loan decisions are left to the group.
        </Alert>
      </div>
    );
  }

  const [queue, threshold] = await Promise.all([loansAwaitingVote(member.id), approvalThreshold()]);
  const waiting = queue.filter((row) => !row.myVote).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loan votes"
        subtitle="Applications from other members. Approving needs two thirds of paid-up native members."
        action={
          <Link href="/loans" className={buttonOutlineClass}>
            My loans
          </Link>
        }
      />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.ok ? (
        <Alert tone="success">
          {params.ok === "approved"
            ? "Vote recorded — that was the final approval needed, the loan is approved."
            : params.ok === "rejected"
              ? "Vote recorded — the group has now rejected this application."
              : "Vote recorded."}
        </Alert>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-3">
        <Stat label="Awaiting your vote" value={String(waiting)} note={waiting === 1 ? "One application" : `${waiting} applications`} />
        <Stat label="Open applications" value={String(queue.length)} note="From other members" />
        <Stat label="Approval threshold" value={`${threshold} votes`} note="Two thirds of paid-up native members" tone="accent" />
      </div>

      {queue.length === 0 ? (
        <Card title="Applications">
          <Empty>Nothing is waiting for a decision. New applications appear here.</Empty>
        </Card>
      ) : (
        <div className="space-y-5">
          {queue.map(({ loan, applicantName, myVote, approve, reject }) => {
            const label = LOAN_LABELS[loan.type as LoanType] ?? loan.type;
            return (
              <section key={loan.id} className="jm-block">
                <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-6 py-4">
                  <div>
                    <p className="jm-eyebrow">{label.replace(" loan", "")} · application #{loan.id}</p>
                    <h2 className="mt-1 text-base font-semibold tracking-tight text-ink">{applicantName}</h2>
                    <p className="mt-1 text-xs text-muted">
                      Requested{" "}
                      {new Date(loan.requestedAt).toLocaleDateString("en-KE", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="jm-numeric text-2xl font-light text-ink">{formatKes(loan.amount)}</p>
                    <p className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">
                      Repayable over {loan.type === "normal" ? "12 months" : "3 months"}
                    </p>
                  </div>
                </header>

                <div className="grid gap-6 px-6 py-5 lg:grid-cols-[1fr_360px] lg:items-start">
                  <div>
                    <p className="jm-label">Purpose</p>
                    <p className="mt-2 text-sm leading-relaxed text-body">{loan.purpose || "Not stated."}</p>

                    <div className="mt-5">
                      <div className="flex items-end justify-between gap-3">
                        <p className="jm-numeric text-2xl font-light leading-none text-ink">
                          {approve}
                          <span className="text-sm text-muted"> of {threshold} approvals</span>
                        </p>
                        <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted">
                          {reject} rejection{reject === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="mt-2.5">
                        <Meter value={approve} max={threshold} />
                      </div>
                      <p className="mt-2 text-xs text-muted">
                        {approve >= threshold
                          ? "Threshold reached."
                          : `${threshold - approve} more approval${threshold - approve === 1 ? "" : "s"} needed to approve.`}
                      </p>
                    </div>

                    {myVote ? (
                      <p className="mt-4 text-xs text-muted">
                        You voted{" "}
                        <span className="font-semibold text-ink">
                          {myVote === "approve" ? "to approve" : "to reject"}
                        </span>
                        . Voting again replaces your previous choice.
                      </p>
                    ) : (
                      <p className="mt-4 text-xs text-muted">You have not voted on this application yet.</p>
                    )}
                  </div>

                  <form action={voteAction} className="space-y-3">
                    <input type="hidden" name="loanId" value={loan.id} />
                    <div>
                      <label className={labelClass} htmlFor={`comment-${loan.id}`}>
                        Note (optional)
                      </label>
                      <input
                        id={`comment-${loan.id}`}
                        name="comment"
                        className={inputClass}
                        placeholder="Reason for your decision"
                      />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button type="submit" name="vote" value="approve" className={buttonJadeClass}>
                        Approve
                      </button>
                      <button
                        type="submit"
                        name="vote"
                        value="reject"
                        className="inline-flex items-center justify-center gap-2 border border-accent-200 bg-surface px-4 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-accent-600 transition hover:bg-accent-50"
                      >
                        Reject
                      </button>
                    </div>
                    <p className="text-[0.62rem] leading-relaxed text-muted">
                      A rejection only closes the loan if it also reaches {threshold} votes.
                    </p>
                  </form>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
