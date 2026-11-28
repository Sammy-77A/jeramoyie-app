# Scheduled jobs (cron)

Two endpoints do the unattended work. Both are protected by `CRON_SECRET` and
both do nothing until that variable exists on the service.

| Job | Path | What it does | How often |
| --- | --- | --- | --- |
| Penalties | `/api/cron/penalties` | Applies the 10% penalty to active loans older than three months; returns how many it touched. | Once a week |
| Reminders | `/api/cron/reminders` | Notifies every paid, active member with no contribution recorded for the current ISO week. | Once a week |

Reminders are not de-duplicated, so scheduling them daily would nag members
daily. Weekly is the intended cadence; put it the evening before your meeting.

## 1. Get the secret

Render → service `jeramoyie` → **Environment** → `CRON_SECRET`. If it is not
there, add it (any 32+ character random string) and let the service redeploy.

## 2. Create the jobs

[cron-job.org](https://cron-job.org) → **Create cronjob**. Repeat for each row.

| Field | Penalties | Reminders |
| --- | --- | --- |
| Title | `Jeramoyie penalties` | `Jeramoyie weekly reminder` |
| URL | `https://jeramoyie-e78p.onrender.com/api/cron/penalties` | `https://jeramoyie-e78p.onrender.com/api/cron/reminders` |
| Schedule | Weekly, Saturday 20:00 | Weekly, Saturday 18:00 |
| Timezone | Africa/Nairobi | Africa/Nairobi |
| Request method | GET | GET |

Under **Advanced → Headers**, add:

```
x-cron-secret: <the value from step 1>
```

Keeping the secret in a header instead of the URL means it never lands in proxy
or server access logs. `?key=<secret>` and `Authorization: Bearer <secret>` also
work if a scheduler cannot set headers.

Enable **notify me when the job fails** and **notify me when the job runs** (at
least for the first month) so a silent 401 is visible.

## 3. Check it worked

The endpoints answer in JSON, so you can run them by hand:

```bash
K="<the secret>"
curl -s -H "x-cron-secret: $K" https://jeramoyie-e78p.onrender.com/api/cron/penalties
curl -s -H "x-cron-secret: $K" https://jeramoyie-e78p.onrender.com/api/cron/reminders
```

Expected:

- `{"status":"ok","penalised":0,"at":"..."}` — penalties are idempotent per run.
- `{"status":"ok","week":48,"year":2026,"reminded":N}` — `N` is how many members
  are missing this week's contribution. It falls to 0 once everyone has paid.
- `401 {"error":"unauthorised"}` — wrong or missing secret.
- `503 {"error":"CRON_SECRET is not configured"}` — the variable is missing on
  the service; nothing else is wrong.

## Notes

- The Render free plan sleeps after ~15 minutes idle. The first call after a
  sleep takes up to a minute; cron-job.org's default timeout is 30 s, so set the
  job timeout to **60 s** or expect occasional timeouts that succeed on retry.
- Reminders only write in-app notifications while `RESEND_API_KEY` is unset. Add
  the Resend key and the same job starts sending email too.
- If a run returns 500, the body carries the error message; check
  `Render → Logs` for the stack.

## Keep-warm ping (free plan)

Render sleeps a free service after about 15 minutes without traffic, so the
first visitor of the morning waits up to a minute. A third job prevents that:

| Field | Value |
| --- | --- |
| Title | `Jeramoyie keep awake` |
| URL | `https://jeramoyie-e78p.onrender.com/api/ping` |
| Schedule | every 10 minutes |
| Headers | none — this endpoint is public by design |
| Timeout | 60 s |

The endpoint answers `OK` (2 bytes, `text/plain`, `no-store`) and touches no
database, so it cannot slow the app or leak anything. It is the cheapest
possible way to keep the container warm; `/api/health` works too but queries
Postgres each time.

One service running 24/7 uses roughly 730 of Render's 750 free instance hours
per month, so this fits without a paid plan.
