import { NextResponse, type NextRequest } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { members, weeklyContributions } from "@/db/schema";
import { isoWeek } from "@/lib/services/ledger";
import { notify } from "@/lib/notify";
import { env } from "@/lib/env";

/**
 * Weekly reminder: notify paid-up members who have no contribution recorded for
 * the current ISO week. Safe to call repeatedly - notifications are not deduped
 * across runs, so schedule it once a week.
 */
export async function GET(request: NextRequest) {
  if (!env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  if (request.nextUrl.searchParams.get("key") !== env.CRON_SECRET) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }

  const { week, year } = isoWeek();

  const owing = await db
    .select({ id: members.id, name: members.name, email: members.email })
    .from(members)
    .where(
      and(
        eq(members.paid, true),
        eq(members.status, "active"),
        sql`not exists (
          select 1 from weekly_contributions w
          where w.member_id = ${members.id}
            and w.week_number = ${week}
            and w.year = ${year}
            and w.status = 'paid'
        )`,
      ),
    );

  for (const member of owing) {
    await notify(
      { userType: "member", userId: member.id, name: member.name, email: member.email },
      "Weekly contribution due",
      `Week ${week} of ${year} is still outstanding. Pay at the meeting or through M-Pesa.`,
      "reminder",
    );
  }

  return NextResponse.json({ status: "ok", week, year, reminded: owing.length });
}
