import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { activeMembers, attendanceForDate, createMeeting, listMeetings, recordAttendance } from "@/lib/services/meetings";
import { logAdminAction } from "@/lib/services/audit";
import { formToObject } from "@/lib/validation";
import { Card, PageHeader, Status, Table, buttonClass, inputClass, labelClass } from "@/components/ui";

export const metadata = { title: "Meetings & attendance" };

async function newMeeting(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const data = formToObject(formData);
  const date = data.meetingDate || new Date().toISOString().slice(0, 10);
  await createMeeting({
    meetingDate: date,
    meetingType: (data.meetingType as "weekly" | "special" | "annual_general") ?? "weekly",
    venue: data.venue,
    agenda: data.agenda,
    createdBy: admin.id,
  });
  await logAdminAction(admin.id, "Meeting created", date);
  redirect(`/admin/attendance?date=${date}`);
}

async function saveRegister(formData: FormData) {
  "use server";
  const admin = await requireAdmin();
  const data = formToObject(formData);
  const date = data.meetingDate;
  if (!date) redirect("/admin/attendance?error=Pick a date");

  const entries: Array<{ memberId: number; status: "present" | "absent" | "excused" | "late"; apologyText?: string }> = [];
  for (const [key, value] of Object.entries(data)) {
    if (!key.startsWith("status-")) continue;
    const memberId = Number(key.slice("status-".length));
    if (!memberId) continue;
    entries.push({
      memberId,
      status: value as "present" | "absent" | "excused" | "late",
      apologyText: data[`apology-${memberId}`],
    });
  }

  await recordAttendance({
    meetingDate: date,
    meetingId: data.meetingId ? Number(data.meetingId) : null,
    entries,
    recordedBy: admin.id,
  });
  await logAdminAction(admin.id, "Attendance recorded", `${date} · ${entries.length} members`);
  redirect(`/admin/attendance?date=${date}&ok=1`);
}

export default async function AdminAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const date = params.date ?? new Date().toISOString().slice(0, 10);

  const [people, register, meetings] = await Promise.all([
    activeMembers(),
    attendanceForDate(date),
    listMeetings(12),
  ]);
  const existing = new Map(register.map((r) => [r.memberId, r]));

  return (
    <div className="space-y-6">
      <PageHeader title="Meetings & attendance" subtitle="One register per meeting date." />

      {params.error ? <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{params.error}</p> : null}
      {params.ok ? <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">Register saved.</p> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Register for a date">
          <form action={saveRegister} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="meetingDate">Date</label>
                <input id="meetingDate" name="meetingDate" type="date" defaultValue={date} className={inputClass} />
              </div>
              <div>
                <label className={labelClass} htmlFor="meetingId">Meeting (optional)</label>
                <select id="meetingId" name="meetingId" className={inputClass} defaultValue="">
                  <option value="">— none —</option>
                  {meetings.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.meetingDate} · {m.meetingType.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {people.map((p) => {
                const row = existing.get(p.id);
                return (
                  <div key={p.id} className="grid grid-cols-[1fr_7rem] items-center gap-2">
                    <span className="truncate text-sm text-gray-700">{p.name}</span>
                    <select
                      name={`status-${p.id}`}
                      defaultValue={row?.status ?? "present"}
                      className="rounded-lg border border-gray-300 px-2 py-1 text-sm"
                    >
                      <option value="present">Present</option>
                      <option value="late">Late</option>
                      <option value="excused">Excused</option>
                      <option value="absent">Absent</option>
                    </select>
                  </div>
                );
              })}
            </div>

            <button type="submit" className={buttonClass}>Save register</button>
          </form>
        </Card>

        <div className="space-y-4">
          <Card title="Schedule a meeting">
            <form action={newMeeting} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="mdate">Date</label>
                  <input id="mdate" name="meetingDate" type="date" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass} htmlFor="mtype">Type</label>
                  <select id="mtype" name="meetingType" className={inputClass}>
                    <option value="weekly">Weekly</option>
                    <option value="special">Special</option>
                    <option value="annual_general">Annual general</option>
                  </select>
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="venue">Venue</label>
                <input id="venue" name="venue" className={inputClass} placeholder="Social hall" />
              </div>
              <div>
                <label className={labelClass} htmlFor="agenda">Agenda</label>
                <textarea id="agenda" name="agenda" rows={2} className={inputClass} />
              </div>
              <button type="submit" className={buttonClass}>Schedule</button>
            </form>
          </Card>

          <Card title="Today's register">
            {register.length === 0 ? (
              <p className="text-sm text-gray-500">Nothing recorded for {date}.</p>
            ) : (
              <Table head={["Member", "Status"]}>
                {register.map((r) => (
                  <tr key={r.memberId}>
                    <td className="py-2 pr-4 text-gray-700">{r.name ?? `#${r.memberId}`}</td>
                    <td className="py-2"><Status value={r.status} /></td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
