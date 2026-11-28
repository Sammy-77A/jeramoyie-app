import Link from "next/link";
import { requirePaidMember } from "@/lib/auth";
import { notificationsFor, unreadNotificationCount } from "@/lib/services/notifications";
import { Empty, PageHeader, buttonGhostClass, buttonOutlineClass } from "@/components/ui";
import { markAllReadAction, markReadAction } from "./actions";

export const metadata = { title: "Alerts" };

const TYPE_LABEL: Record<string, string> = {
  approval: "Approved",
  rejection: "Declined",
  payment: "Payment",
  reminder: "Reminder",
  general: "Notice",
};

const TYPE_TONE: Record<string, string> = {
  approval: "border-jade-600/40 bg-jade-600/10 text-jade-700",
  rejection: "border-accent-600/40 bg-accent-600/10 text-accent-600",
  payment: "border-line bg-canvas text-ink",
  reminder: "border-line bg-canvas text-muted",
  general: "border-line bg-canvas text-muted",
};

const when = (value: Date | string) => {
  const date = new Date(value);
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h ago`;
  if (mins < 60 * 24 * 7) return `${Math.round(mins / (60 * 24))}d ago`;
  return date.toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric" });
};

export default async function NotificationsPage() {
  const member = await requirePaidMember();
  const [rows, unread] = await Promise.all([
    notificationsFor(member.id),
    unreadNotificationCount(member.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        eyebrow="Alerts"
        title={unread > 0 ? `${unread} unread` : "All caught up"}
        subtitle={
          unread > 0
            ? "Decisions, reminders and payments addressed to you. Clear them once you have read them."
            : "Nothing new. Decisions, reminders and payments land here."
        }
        action={
          unread > 0 ? (
            <form action={markAllReadAction}>
              <button className={buttonOutlineClass}>Mark all read</button>
            </form>
          ) : null
        }
      />

      {rows.length === 0 ? (
        <Empty>No alerts yet. When the committee decides on a loan or a reminder is due, it appears here.</Empty>
      ) : (
        <ul className="jm-block divide-y divide-line">
          {rows.map((row) => (
            <li
              key={row.id}
              className={`flex flex-wrap items-start gap-4 px-6 py-5 ${row.isRead ? "bg-surface/60" : "bg-surface"}`}
            >
              <span
                aria-hidden
                className={`mt-1.5 h-2 w-2 shrink-0 ${row.isRead ? "bg-line-strong" : "bg-accent-600"}`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className={`text-sm font-semibold ${row.isRead ? "text-body" : "text-ink"}`}>{row.title}</h2>
                  <span
                    className={`border px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-[0.16em] ${
                      TYPE_TONE[row.type] ?? TYPE_TONE.general
                    }`}
                  >
                    {TYPE_LABEL[row.type] ?? row.type}
                  </span>
                  {row.emailSent ? (
                    <span className="text-[0.58rem] uppercase tracking-[0.14em] text-muted">emailed</span>
                  ) : null}
                  <span className="ml-auto shrink-0 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted">
                    {when(row.createdAt)}
                  </span>
                </div>
                <p className={`mt-1.5 whitespace-pre-line text-sm leading-relaxed ${row.isRead ? "text-muted" : "text-body"}`}>
                  {row.message}
                </p>
              </div>
              <div className="w-24 shrink-0 text-right">
                {row.isRead ? null : (
                  <form action={markReadAction}>
                    <input type="hidden" name="id" value={row.id} />
                    <button className={`${buttonGhostClass} px-0 text-[0.62rem]`}>Mark read</button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {rows.length >= 60 ? "Showing your latest 60 alerts." : `${rows.length} alert${rows.length === 1 ? "" : "s"} in total.`}
        </p>
        <Link href="/dashboard" className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted hover:text-ink">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
