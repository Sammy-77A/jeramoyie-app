import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import {
  attendanceForDate,
  getMeeting,
  MEETING_TYPE_LABELS,
  minutesRevisions,
  officeBearers,
  registerTotals,
  type MeetingKind,
  type MeetingStatus,
} from "@/lib/services/meetings";
import {
  Alert,
  buttonClass,
  buttonJadeClass,
  buttonOutlineClass,
  Card,
  Empty,
  inputClass,
  labelClass,
  PageHeader,
  Status,
  Table,
  linkClass,
} from "@/components/ui";
import { assignMeetingRoles, changeMeetingStatus, updateMeeting, writeMinutes } from "../actions";

export const metadata = { title: "Meeting" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDate(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return value;
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
}

function formatStamp(value: Date | string) {
  const d = new Date(value);
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()} · ${String(
    d.getHours(),
  ).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const OK_MESSAGES: Record<string, string> = {
  "1": "Meeting scheduled.",
  details: "Agenda and venue saved.",
  minutes: "Minutes saved. The previous text is kept as a revision.",
  status: "Meeting status updated.",
  roles: "Chairperson and secretary saved.",
};

/** Status moves that make sense from the current one. */
const NEXT_STATUS: Record<MeetingStatus, MeetingStatus[]> = {
  scheduled: ["ongoing", "completed", "cancelled"],
  ongoing: ["completed", "cancelled"],
  completed: ["ongoing"],
  cancelled: ["scheduled"],
};

export default async function AdminMeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;
  const meetingId = Number(id);
  if (!Number.isInteger(meetingId) || meetingId <= 0) notFound();

  const meeting = await getMeeting(meetingId);
  if (!meeting) notFound();

  const [register, revisions, bearers] = await Promise.all([
    attendanceForDate(meeting.meetingDate),
    minutesRevisions(meeting.id),
    officeBearers(),
  ]);
  const totals = registerTotals(register);
  const status = meeting.status as MeetingStatus;

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        title={formatDate(meeting.meetingDate)}
        subtitle={`${MEETING_TYPE_LABELS[meeting.meetingType as MeetingKind]}${
          meeting.venue ? ` · ${meeting.venue}` : ""
        } · scheduled ${formatStamp(meeting.createdAt)}`}
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <Link href={`/admin/attendance?date=${meeting.meetingDate}`} className={buttonOutlineClass}>
              Attendance register
            </Link>
            <Link href="/admin/meetings" className={buttonOutlineClass}>
              All meetings
            </Link>
          </div>
        }
      />

      {query.error ? <Alert tone="error">{query.error}</Alert> : null}
      {query.ok ? <Alert tone="success">{OK_MESSAGES[query.ok] ?? "Saved."}</Alert> : null}

      <div className="flex flex-wrap items-center gap-4">
        <Status value={status} />
        <span className="text-xs text-muted">
          {totals.total === 0
            ? "No register recorded"
            : `${totals.present + totals.late} present or late · ${totals.excused} excused · ${totals.absent} absent`}
        </span>
        {meeting.chairpersonName ? (
          <span className="text-xs text-muted">Chairperson {meeting.chairpersonName}</span>
        ) : null}
        {meeting.secretaryName ? (
          <span className="text-xs text-muted">Secretary {meeting.secretaryName}</span>
        ) : null}
      </div>

      <Card
        title="Status"
        subtitle="Close the meeting once the minutes are written; cancelling keeps the row for the record."
      >
        <div className="flex flex-wrap gap-2">
          {NEXT_STATUS[status].map((next) => (
            <form key={next} action={changeMeetingStatus}>
              <input type="hidden" name="meetingId" value={meeting.id} />
              <input type="hidden" name="status" value={next} />
              <button
                type="submit"
                className={next === "completed" ? buttonJadeClass : buttonOutlineClass}
              >
                Mark {next}
              </button>
            </form>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Agenda and venue" subtitle="The date is fixed once the register exists.">
          <form action={updateMeeting} className="space-y-3">
            <input type="hidden" name="meetingId" value={meeting.id} />
            <div>
              <label className={labelClass} htmlFor="meetingType">
                Type
              </label>
              <select
                id="meetingType"
                name="meetingType"
                className={inputClass}
                defaultValue={meeting.meetingType}
              >
                <option value="weekly">Weekly</option>
                <option value="special">Special</option>
                <option value="annual_general">Annual general</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="venue">
                Venue
              </label>
              <input id="venue" name="venue" className={inputClass} defaultValue={meeting.venue ?? ""} />
            </div>
            <div>
              <label className={labelClass} htmlFor="agenda">
                Agenda
              </label>
              <textarea
                id="agenda"
                name="agenda"
                rows={8}
                className={inputClass}
                defaultValue={meeting.agenda ?? ""}
              />
            </div>
            <button type="submit" className={buttonClass}>
              Save details
            </button>
          </form>
        </Card>

        <Card title="Who ran it" subtitle="Shown on the minutes and the member's record.">
          <form action={assignMeetingRoles} className="space-y-3">
            <input type="hidden" name="meetingId" value={meeting.id} />
            <div>
              <label className={labelClass} htmlFor="chairpersonId">
                Chairperson
              </label>
              <select
                id="chairpersonId"
                name="chairpersonId"
                className={inputClass}
                defaultValue={meeting.chairpersonId ?? ""}
              >
                <option value="">— none —</option>
                {bearers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} · {b.role}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="secretaryId">
                Secretary
              </label>
              <select
                id="secretaryId"
                name="secretaryId"
                className={inputClass}
                defaultValue={meeting.secretaryId ?? ""}
              >
                <option value="">— none —</option>
                {bearers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} · {b.role}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className={buttonClass}>
              Save roles
            </button>
          </form>
        </Card>
      </div>

      <Card
        title="Minutes"
        subtitle="Each save keeps the previous text as a revision below."
        action={
          <Link href={`/admin/attendance?date=${meeting.meetingDate}`} className={linkClass}>
            Registrar →
          </Link>
        }
      >
        <form action={writeMinutes} className="space-y-3">
          <input type="hidden" name="meetingId" value={meeting.id} />
          <textarea
            name="minutes"
            rows={14}
            className={inputClass}
            defaultValue={meeting.minutes ?? ""}
            placeholder={"Present: …\n\n1. Opening prayer at 10:04.\n2. Previous minutes read and confirmed.\n\nResolutions: …"}
          />
          <button type="submit" className={buttonClass}>
            Save minutes
          </button>
        </form>
      </Card>

      <Card
        title="Register"
        subtitle={`${totals.present} present · ${totals.late} late · ${totals.excused} excused · ${totals.absent} absent`}
      >
        {register.length === 0 ? (
          <Empty>
            No register for {formatDate(meeting.meetingDate)} yet.{" "}
            <Link href={`/admin/attendance?date=${meeting.meetingDate}`} className={linkClass}>
              Record it
            </Link>
            .
          </Empty>
        ) : (
          <Table head={["Member", "Phone", "Status", "Apology"]}>
            {register.map((row) => (
              <tr key={row.memberId}>
                <td className="py-2 pr-4 text-body">{row.name ?? `#${row.memberId}`}</td>
                <td className="jm-numeric py-2 pr-4 text-body">{row.phone ?? "—"}</td>
                <td className="py-2 pr-4">
                  <Status value={row.status} />
                </td>
                <td className="py-2 text-muted">{row.apologyText ?? "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Minutes history" subtitle="Newest revision first.">
        {revisions.length === 0 ? (
          <Empty>No saved minutes yet.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {revisions.map((rev, index) => (
              <li key={rev.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted">
                    Revision {revisions.length - index}
                  </p>
                  <p className="text-xs text-muted">
                    {rev.recorderName ?? "Office"} · {formatStamp(rev.createdAt)}
                  </p>
                </div>
                <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap border-l-2 border-line pl-3 text-sm text-body">
                  {rev.minutesText}
                </pre>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
