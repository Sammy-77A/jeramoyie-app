import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { pastEvents, upcomingEvents } from "@/lib/services/events";
import { formatDay, weekdayOf } from "@/lib/dates";
import {
  Alert,
  buttonClass,
  buttonOutlineClass,
  Card,
  Empty,
  inputClass,
  labelClass,
  PageHeader,
  Table,
  linkClass,
} from "@/components/ui";
import { addEvent, removeEvent } from "./actions";

export const metadata = { title: "Events" };

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const [upcoming, past] = await Promise.all([upcomingEvents(), pastEvents()]);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        title="Events"
        subtitle="What the public events page shows. Meetings are pulled from the meeting calendar automatically."
        action={
          <Link href="/events" className={buttonOutlineClass} target="_blank">
            View public page
          </Link>
        }
      />

      {params.error ? <Alert tone="error">{params.error}</Alert> : null}
      {params.ok === "removed" ? <Alert tone="success">Event removed.</Alert> : null}
      {params.ok && params.ok !== "removed" ? <Alert tone="success">Event published.</Alert> : null}

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Upcoming" subtitle="Ordered by date. Each one also appears on /events.">
          {upcoming.length === 0 ? (
            <Empty>Nothing scheduled. Add the next workshop, meeting or ceremony on the right.</Empty>
          ) : (
            <Table
              head={["Date", "Event", "Location", { label: "Remove", align: "right" }]}
            >
              {upcoming.map((event) => (
                <tr key={event.id}>
                  <td className="py-2 pr-4 whitespace-nowrap">
                    <span className="font-medium text-ink">{formatDay(event.eventDate)}</span>
                    <span className="ml-2 text-[0.6rem] uppercase tracking-[0.14em] text-muted">
                      {weekdayOf(event.eventDate).slice(0, 3)}
                    </span>
                  </td>
                  <td className="py-2 pr-4">
                    <span className="block text-body">{event.title}</span>
                    {event.description ? (
                      <span className="mt-0.5 block max-w-md truncate text-xs text-muted">{event.description}</span>
                    ) : null}
                  </td>
                  <td className="py-2 pr-4 text-body">{event.location ?? "—"}</td>
                  <td className="py-2 text-right">
                    <form action={removeEvent}>
                      <input type="hidden" name="eventId" value={event.id} />
                      <button
                        type="submit"
                        className="px-2 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted transition hover:text-accent-600"
                      >
                        Remove
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card title="Post an event" subtitle="Keep the description short: it is read on a phone.">
          <form action={addEvent} className="space-y-3">
            <div>
              <label className={labelClass} htmlFor="eventDate">
                Date
              </label>
              <input id="eventDate" name="eventDate" type="date" required defaultValue={today} className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="title">
                Title
              </label>
              <input
                id="title"
                name="title"
                required
                maxLength={200}
                className={inputClass}
                placeholder="Financial literacy workshop"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="location">
                Location
              </label>
              <input
                id="location"
                name="location"
                maxLength={160}
                className={inputClass}
                placeholder="Kisumu Social Hall"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="description">
                Description
              </label>
              <textarea
                id="description"
                name="description"
                rows={4}
                maxLength={4000}
                className={inputClass}
                placeholder="What happens, at what time, and what to bring."
              />
            </div>
            <button type="submit" className={buttonClass}>
              Publish event
            </button>
          </form>
        </Card>
      </div>

      <Card title="Past events" subtitle="Kept for the record. Remove one only if it was posted in error.">
        {past.length === 0 ? (
          <Empty>No past events.</Empty>
        ) : (
          <Table head={["Date", "Event", "Location", { label: "Remove", align: "right" }]}>
            {past.map((event) => (
              <tr key={event.id}>
                <td className="py-2 pr-4 whitespace-nowrap text-muted">{formatDay(event.eventDate)}</td>
                <td className="py-2 pr-4 text-body">{event.title}</td>
                <td className="py-2 pr-4 text-muted">{event.location ?? "—"}</td>
                <td className="py-2 text-right">
                  <form action={removeEvent}>
                    <input type="hidden" name="eventId" value={event.id} />
                    <button
                      type="submit"
                      className="px-2 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted transition hover:text-accent-600"
                    >
                      Remove
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <p className="text-xs text-muted">
        Members can also see these dates on <Link href="/events" className={linkClass}>the public events page</Link>{" "}
        before they sign in.
      </p>
    </div>
  );
}
