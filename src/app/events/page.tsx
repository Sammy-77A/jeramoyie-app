import Link from "next/link";
import { readTheme } from "@/lib/theme-server";
import { ThemeToggle } from "@/components/theme-toggle";
import { formatDay, weekdayOf } from "@/lib/dates";
import { MEETING_TYPE_LABELS, type MeetingKind } from "@/lib/services/meetings";
import { upcomingEvents, upcomingMeetings } from "@/lib/services/events";

export const metadata = {
  title: "Events",
  description: "Upcoming meetings, workshops and ceremonies of the Jeramoyie savings group.",
};

export const dynamic = "force-dynamic";

/** Day and month, split so the card can show a printed-calendar date block. */
function dateParts(value: string) {
  const [day, month, year] = formatDay(value).split(" ");
  return { day, month, year, weekday: weekdayOf(value) };
}

export default async function EventsPage() {
  const theme = await readTheme();
  const [events, meetings] = await Promise.all([upcomingEvents(), upcomingMeetings()]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1180px] items-center gap-6 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center bg-accent-600 text-lg font-semibold text-white">
              J
            </span>
            <span className="leading-tight">
              <span className="block text-[0.95rem] font-semibold tracking-tight text-ink">Jeramoyie</span>
              <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-muted">
                Savings &amp; Credit
              </span>
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-3">
            <Link
              href="/"
              className="hidden px-3 py-2 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-muted transition hover:text-ink sm:block"
            >
              Home
            </Link>
            <Link
              href="/community/login"
              className="hidden px-3 py-2 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-muted transition hover:text-ink sm:block"
            >
              Community
            </Link>
            <Link
              href="/login"
              className="px-3 py-2 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-ink transition hover:text-accent-600"
            >
              Member sign in
            </Link>
            <Link
              href="/register"
              className="border border-accent-700 bg-accent-600 px-4 py-2.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-accent-700"
            >
              Join
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-[1180px] px-4 pb-4 pt-14 sm:px-6">
          <p className="jm-eyebrow">The calendar</p>
          <h1 className="jm-display mt-3 text-[2.2rem] leading-tight sm:text-[2.8rem]">What is coming up</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-body">
            Meetings, workshops and ceremonies of the group. The office posts each one; members also see the
            register and minutes inside their account after the meeting.
          </p>
        </section>

        <section className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
          {events.length === 0 ? (
            <div className="border border-line bg-surface px-6 py-10">
              <p className="text-sm text-body">No events are posted at the moment.</p>
              <p className="mt-2 text-xs text-muted">
                The office adds them from the console. Regular meetings below are taken straight from the
                meeting calendar, so they appear the moment they are scheduled.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line border-y border-line bg-surface">
              {events.map((event) => {
                const parts = dateParts(event.eventDate);
                return (
                  <li key={event.id} className="flex flex-col gap-4 px-6 py-6 sm:flex-row sm:items-start">
                    <div className="w-[5.5rem] shrink-0 border border-line py-3 text-center">
                      <p className="jm-numeric text-2xl font-light leading-none text-ink">{parts.day}</p>
                      <p className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-accent-600">
                        {parts.month} {parts.year}
                      </p>
                      <p className="mt-1 text-[0.6rem] uppercase tracking-[0.14em] text-muted">{parts.weekday}</p>
                    </div>
                    <div className="flex-1">
                      <h2 className="text-base font-semibold tracking-tight text-ink">{event.title}</h2>
                      {event.location ? (
                        <p className="mt-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted">
                          {event.location}
                        </p>
                      ) : null}
                      {event.description ? (
                        <p className="mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-body">
                          {event.description}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="border-t border-line bg-canvas">
          <div className="mx-auto max-w-[1180px] px-4 py-12 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="jm-eyebrow">Meetings</p>
                <h2 className="mt-2 text-xl font-semibold tracking-tight text-ink">The next sittings</h2>
              </div>
              <Link
                href="/login"
                className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-accent-600 underline-offset-4 hover:underline"
              >
                Members see the register →
              </Link>
            </div>

            {meetings.length === 0 ? (
              <p className="mt-6 border-l-2 border-line pl-4 text-sm text-muted">
                No meeting is scheduled yet.
              </p>
            ) : (
              <ul className="mt-6 divide-y divide-line border-y border-line bg-surface">
                {meetings.map((meeting) => (
                  <li key={meeting.id} className="flex flex-wrap items-baseline gap-x-6 gap-y-2 px-6 py-4">
                    <span className="jm-numeric w-28 text-sm text-ink">{formatDay(meeting.meetingDate)}</span>
                    <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-accent-600">
                      {MEETING_TYPE_LABELS[meeting.meetingType as MeetingKind] ?? meeting.meetingType}
                    </span>
                    <span className="text-sm text-body">{meeting.venue ?? "Venue to be confirmed"}</span>
                    {meeting.agenda ? (
                      <span className="w-full truncate text-xs text-muted sm:w-auto sm:flex-1">
                        {meeting.agenda.split("\n")[0]}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-foot">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-3 px-4 py-5 text-[0.62rem] uppercase tracking-[0.16em] text-white/60 sm:px-6">
          <span>© {new Date().getFullYear()} Jeramoyie</span>
          <span className="ml-auto flex flex-wrap items-center gap-5">
            <Link href="/" className="hover:text-white">Home</Link>
            <Link href="/login" className="hover:text-white">Member sign in</Link>
            <Link href="/community/login" className="hover:text-white">Community</Link>
            <Link href="/register" className="hover:text-white">Join</Link>
            <ThemeToggle mode={theme} variant="footer" />
          </span>
        </div>
      </footer>
    </div>
  );
}
