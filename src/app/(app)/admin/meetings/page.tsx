import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listMeetingsWithRegister, MEETING_TYPE_LABELS, type MeetingKind } from "@/lib/services/meetings";
import {
  Alert,
  buttonClass,
  Card,
  Empty,
  inputClass,
  labelClass,
  PageHeader,
  Stat,
  Status,
  Table,
  linkClass,
} from "@/components/ui";
import { scheduleMeeting } from "./actions";

export const metadata = { title: "Meetings" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Dates are stored as YYYY-MM-DD; print them without a timezone shift. */
function formatDate(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return value;
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
}

export default async function AdminMeetingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const rows = await listMeetingsWithRegister();

  const completed = rows.filter((m) => m.status === "completed").length;
  const scheduled = rows.filter((m) => m.status === "scheduled" || m.status === "ongoing").length;
  const withMinutes = rows.filter((m) => m.hasMinutes).length;
  const registers = rows.filter((m) => m.registered > 0);
  const averageTurnout =
    registers.length === 0
      ? 0
      : Math.round(
          (registers.reduce((sum, m) => sum + m.attended / Math.max(m.registered, 1), 0) / registers.length) * 100,
        );

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        title="Meetings"
        subtitle="The calendar, the agenda and the minutes. Attendance is recorded separately."
        action={
          <Link href="/admin/attendance" className={linkClass}>
            Attendance register →
          </Link>
        }
      />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Meetings on file" value={String(rows.length)} note={`${completed} completed`} />
        <Stat label="Scheduled" value={String(scheduled)} note="Upcoming or in session" />
        <Stat label="Minutes written" value={String(withMinutes)} note={`${rows.length - withMinutes} still open`} tone="jade" />
        <Stat
          label="Average turnout"
          value={rows.length === 0 ? "—" : `${averageTurnout}%`}
          note="Present or late, over recorded registers"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
        <Card title="All meetings" subtitle="Newest first, with the register and minutes status.">
          {rows.length === 0 ? (
            <Empty>No meetings scheduled yet. Use the form on the right to add the first one.</Empty>
          ) : (
            <Table
              head={[
                "Date",
                "Type",
                "Venue",
                { label: "Attended", align: "right" },
                "Minutes",
                "Status",
                "",
              ]}
            >
              {rows.map((meeting) => (
                <tr key={meeting.id}>
                  <td className="py-2 pr-4 font-medium text-ink">{formatDate(meeting.meetingDate)}</td>
                  <td className="py-2 pr-4 text-body">{MEETING_TYPE_LABELS[meeting.meetingType as MeetingKind]}</td>
                  <td className="py-2 pr-4 text-body">{meeting.venue ?? "—"}</td>
                  <td className="jm-numeric py-2 pr-4 text-right text-body">
                    {meeting.registered === 0 ? "—" : `${meeting.attended}/${meeting.registered}`}
                  </td>
                  <td className="py-2 pr-4 text-body">{meeting.hasMinutes ? "Written" : "—"}</td>
                  <td className="py-2 pr-4">
                    <Status value={meeting.status} />
                  </td>
                  <td className="py-2 text-right">
                    <Link href={`/admin/meetings/${meeting.id}`} className={linkClass}>
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card title="Schedule a meeting" subtitle="Members see the register for this date once attendance is taken.">
          <form action={scheduleMeeting} className="space-y-3">
            <div>
              <label className={labelClass} htmlFor="meetingDate">
                Date
              </label>
              <input
                id="meetingDate"
                name="meetingDate"
                type="date"
                required
                defaultValue={new Date().toISOString().slice(0, 10)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="meetingType">
                Type
              </label>
              <select id="meetingType" name="meetingType" className={inputClass} defaultValue="weekly">
                <option value="weekly">Weekly</option>
                <option value="special">Special</option>
                <option value="annual_general">Annual general</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="venue">
                Venue
              </label>
              <input id="venue" name="venue" className={inputClass} placeholder="Social hall" />
            </div>
            <div>
              <label className={labelClass} htmlFor="agenda">
                Agenda
              </label>
              <textarea
                id="agenda"
                name="agenda"
                rows={4}
                className={inputClass}
                placeholder={"1. Opening prayer\n2. Confirm previous minutes\n3. Loan approvals"}
              />
            </div>
            <button type="submit" className={buttonClass}>
              Schedule meeting
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
