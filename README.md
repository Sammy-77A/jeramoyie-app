# Jeramoyie

Member-owned savings and credit platform: savings books, loans, welfare, meetings
and dividends — plus a separate community lending book for non-members.

This is a remaster of the PHP application in `../jeramy1`. Feature-by-feature
fidelity is tracked in [`docs/INVENTORY.md`](docs/INVENTORY.md).

## Stack and why

| Choice | Reason |
|---|---|
| **Next.js 16 (App Router) + TypeScript** | Server-rendered forms and server actions cover the old page-per-file model without an API layer; one language removes the "hand-built SQL string" class of bugs. |
| **Postgres + Drizzle ORM** | The old schema lived in MySQL with three near-identical loan tables. Postgres gives real constraints and numeric money; Drizzle keeps queries typed and migrations reviewable. |
| **Server-side sessions in Postgres** | No PHP session files, works across instances, and every guard (`requireMember`, `requireAdmin`) is enforced where the data is read. |
| **Tailwind v4** | Same look-and-feel target as the old Bootstrap screens, without a second stylesheet to keep in sync. |

Deployment target: Render web service (Node runtime) + Neon Postgres.

## Payments are pluggable

No page or service names a gateway. `src/lib/payments/types.ts` defines the
contract, `src/lib/payments/providers/*` holds adapters, and `PAYMENT_PROVIDER`
picks one at runtime. The shipped adapters are:

| id | Behaviour |
|---|---|
| `manual` | No gateway: payments are recorded by an office bearer. Default. |
| `payhero` | M-Pesa collections through PayHero (STK Push + status query + callback). |
| `daraja` | Safaricom STK Push + B2C, used only when that adapter is selected. |

To switch (Paystack, a bank API), add `providers/<id>.ts` implementing
`PaymentProvider`, register it in `providers/index.ts`, and set
`PAYMENT_PROVIDER`. Webhooks arrive at `/api/payments/webhook/<provider-id>` and
the adapter translates its own payload; the ledger code never changes.

### PayHero

Set three variables and the member pages start offering "Pay with M-Pesa":

| Variable | Where to get it |
|---|---|
| `PAYMENT_PROVIDER` | `payhero` |
| `PAYHERO_API_USERNAME` | PayHero dashboard → API Keys, the key's username |
| `PAYHERO_API_PASSWORD` | The same key's password |
| `PAYHERO_CHANNEL_ID` | The numeric id of the M-Pesa channel you collect on |

`PAYHERO_AUTH_TOKEN` is accepted instead of the pair when PayHero hands you a
single pre-minted Basic token.

The registration fee uses the same collection path: an unpaid member sees the
fee on `/pending` and a successful callback flips `members.paid` instead of
posting to a ledger, so the account unlocks without an office bearer.

The adapter posts to `https://backend.payhero.co.ke/api/v2/payments`, stores the
returned `CheckoutRequestID` on the payment row, and reconciles the callback
(`response.CheckoutRequestID` → receipt, amount, result).

### Webhook authenticity

`/api/payments/webhook/<provider>` accepts a delivery only if it proves it came
from the gateway. Two proofs work, and every comparison is constant-time:

- **a signature** — HMAC-SHA256 of the raw body, sent as `sha256=<hex>`, bare
  hex, or base64 (Daraja's style), in `x-webhook-signature`,
  `x-payhero-signature` or `x-signature`;
- **a shared key** — `?key=`, `x-webhook-secret:`, or `Authorization: Bearer`.

The secret is looked up per provider first (`PAYHERO_WEBHOOK_SECRET`,
`DARAJA_WEBHOOK_SECRET`) and falls back to the shared
`PAYMENT_WEBHOOK_SECRET`. With `PAYMENT_WEBHOOK_STRICT=true` a gateway with no
secret configured is refused outright instead of quietly accepted — worth
setting in production.

Money out is recorded by hand. PayHero publishes no send-money endpoint, so
**Office → Dividends** and **Office → Welfare** ask the treasurer to type the
M-Pesa code (or a cash note) and record the payment; that stores the reference,
writes an audit row and notifies the member. If a provider that supports
transfers is connected later, the same screens grow a send button without any
other change. Full runbook and the adapter contract: [docs/PAYOUTS.md](docs/PAYOUTS.md).

## Opening balances

Admin → Finance → Opening balances loads the cash and shares the group already
holds. It is preview-first: nothing is written until the review table is
confirmed, every amount lands as a ledger row described "Opening balance", and a
member who already has one is skipped, so the page can be reopened safely. The
run is written to the office audit log with the three totals.

## Backups

`.github/workflows/db-backup.yml` dumps the database nightly (01:20 UTC) with
`pg_dump`, gzips it, and keeps 30 days of artifacts. It fails the run if the
`DATABASE_URL` secret is missing or the dump comes back suspiciously small.

Restore a copy into a scratch database first, never straight over production:

```bash
gunzip -c jeramoyie-YYYY-MM-DD.sql.gz | psql "$SCRATCH_DATABASE_URL"
```

Neon also keeps its own restore history; the artifact is the copy you hold
yourself.

## Getting started

```bash
npm install

# local database: PGlite (Postgres in WASM) opened in-process — no server to start

cp .env.example .env.local         # then set SESSION_SECRET
# DATABASE_URL=pglite:.pglite-data   (already the local default)

npm run db:local                   # migrations, via a socket that starts and stops itself
node scripts/seed.mjs              # 1 chairperson + 2 members
npm run dev
```

The app never talks to a database daemon in development: `src/db/index.ts` opens
`.pglite-data` inside the Next server process. Only `drizzle-kit` needs the
Postgres wire protocol, so `npm run db:local` boots a socket on 5433 for the
length of one command. That also keeps the data directory open in exactly one
process at a time.

Seed accounts (password `Password123`):

| Phone | Who | Notes |
|---|---|---|
| `254700000001` | Grace Wanjiru | Chairperson, admin console |
| `254700000002` | Peter Otieno | Member with savings, shares, an active loan |
| `254700000003` | Amina Yusuf | Registered but unpaid (sees `/pending`) |

Against Neon, set `DATABASE_URL` to the pooled connection string and run the
same `drizzle-kit migrate`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Next dev server |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit + database tests (see below) |
| `npm run test:watch` | The same, watching for changes |
| `npm run db:generate` | Generate SQL from schema changes |
| `npm run db:migrate` | Apply migrations |
| `npm run db:local` | Apply migrations to the local PGlite database |
| `npm run db:push:local` | Push the schema to the local PGlite database |
| `npm run db:studio:local` | Drizzle Studio over the local PGlite database |
| `node scripts/seed.mjs` | Seed demo members and money |

## Tests

`npm test` runs two kinds of test:

- **unit** (`tests/unit`) — pure functions: money rounding, phone
  normalisation, calendar-day formatting.
- **integration** (`tests/integration`) — the real services against a throwaway
  PGlite database built by the same migrations the app ships. These cover the
  ledger (balance-after, overdraft refusal), the payment webhook (credited
  once, retryable when the ledger write fails, registration unlock) and loan
  decisions (two-thirds threshold, no self-approval).

`.github/workflows/ci.yml` runs `typecheck`, `test` and `build` on every push
and pull request, and the tests need no database service.

## What the money paths guarantee

These hold by construction, and the integration tests pin them down:

- **A payment is claimed and posted in one transaction.** The webhook marks a
  row completed *and* writes the ledger in the same commit; if the write fails
  the row stays `pending` and the route answers `500` so the provider retries.
  Claiming first would leave money marked received but never credited.
- **Duplicate callbacks credit once.** The claim is a conditional update
  (`where status = 'pending'`), so the second delivery finds nothing to claim.
- **Per-member ledger writes are serialised.** Each movement locks the member
  row before reading the previous balance, so `balance_after` cannot be
  computed from a stale read.
- **Loan decisions cannot race.** Approval and rejection only apply to a
  `pending` loan, and nobody — including the Loan Chairperson — can decide
  their own application.
- **Collected-but-uncredited payments surface.** A payment left behind by a
  hard failure is listed under *Finance → Collected but not credited* for an
  office bearer to record by hand.
- **Community repayments are witnessed, never self-attested.** A community
  customer cannot post money to the community book: `repayLoan` refuses a call
  that is neither bound to the session customer nor recorded by an office
  bearer, and the customer's loan lookup carries their id so a foreign loan
  reads as missing. Office staff post the repayment from the community book.

## Business rules carried over

- Normal loan: **2× normal savings**, capped at **KSh 500,000**, due in 12 months.
- Uwezo loan: fixed tiers of **KSh 5,000 / 10,000**, requiring a **1,000 / 2,000**
  welfare contribution, due in 3 months.
- Table banking loan: due in 3 months.
- Approval: **2/3 of native paid-up members** must vote approve for automatic
  approval; the **Loan Chairperson** may approve instantly.
- Penalties: **10%** accrues after 3 months on active loans.
- Dividends: distributed in proportion to `savings + paid weekly contributions`,
  paid by M-Pesa, cash or reinvested into savings, and each payout is recorded
  by the office with its reference.
- Registration is only useful once the membership fee is received.

## Troubleshooting

**`write CONNECT_TIMEOUT` on /api/health or any page.** The old local setup ran
PGlite behind `@electric-sql/pglite-socket` on port 5433. That server pins its
internal query queue to "processing" when a query rejects, so a dev server killed
mid-query left it permanently deaf: every later connection timed out, while a
plain `node` script pointed at a fresh server worked. The app no longer uses a
socket daemon, so this cannot happen — if the message appears, `DATABASE_URL`
still points at a loopback Postgres; set it to `pglite:.pglite-data`.

**500s from a route that reads an older column.** The local data directory is a
snapshot of whenever you last migrated. `npm run db:local` brings it up to date.

## Layout

```
src/
  app/
    (auth)/            login, register
    (app)/             member area: dashboard, savings, loans, welfare, profile
    api/               M-Pesa callbacks, cron endpoints
    community/         customer portal and its admin console
  components/          app shell and UI pieces
  db/
    schema/            enums, identity, finance, meetings, community
  lib/                 auth, session, validation, money, rate limiting, finance summary
scripts/               dev database, seed, reset
drizzle/               generated SQL migrations
```
