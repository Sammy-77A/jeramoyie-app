# Payouts: how money leaves the group

Money comes **in** automatically and goes **out** by hand. That is a deliberate
decision, not a missing feature.

## Why

The live gateway is PayHero, used for M-Pesa collections (savings, shares,
welfare contributions, the registration fee, loan repayments). PayHero's public
API documents STK push and transaction status only — there is no send-money /
B2C endpoint to integrate against. Guessing at one would risk sending real money
through an unverified path, so the office pays out manually and records it.

## The runbook

### Dividends

1. **Office → Dividends**, pick the year, **Distribute**. Members whose
   preference is savings are credited to savings immediately; everyone else is
   queued as a pending payout.
2. Pay each person from the M-Pesa phone (or cash at the meeting), in the
   amount shown in "Payouts to hand over".
3. On the same row choose **M-Pesa** or **Cash**, type the M-Pesa code (or a
   short note), and press **Mark paid**.

That records the method, the reference, who processed it and the date, writes an
audit entry, and notifies the member: *"KSh 1,200 was paid to you by M-Pesa
(reference QK...) "*.

### Welfare

1. **Office → Welfare**: approve a claim.
2. Pay the member from the M-Pesa phone or in cash.
3. Choose **Cash** or **M-Pesa**, type the code, press **Record payment**.

The claim moves to `paid`, stores the method and reference, is audited, and the
member gets a notification.

Records are the source of truth: if an M-Pesa code is typed in, the member's
screen and the audit log both show it.

## What the books look like

| Screen | After a manual payout |
| --- | --- |
| `share_out_history` | `payout_status = completed`, `payout_method`, `transaction_reference`, `processed_by` |
| `welfare_requests` | `status = paid`, `payment_method`, `payment_reference`, `payment_date`, `amount_paid` |
| Notifications | one "payment" row per member, emailed when they have an address |
| Audit log | "Dividend paid" / "Welfare paid" with method and reference |

Re-recording is blocked: a completed payout throws "Already marked paid", and a
claim that is not `approved` cannot be paid.

## Adding a provider later

Everything outbound sits behind one optional method in
`src/lib/payments/types.ts`:

```ts
sendPayout?(input: PayoutRequest): Promise<PayoutResult>;
```

To switch payouts to a provider:

1. Implement the adapter in `src/lib/payments/providers/<name>.ts` with
   `sendPayout`, plus `isConfigured()`.
2. Register it in `providers/index.ts` and extend `PAYMENT_PROVIDER` in
   `src/lib/env.ts`.
3. Set the credentials and `PAYMENT_PROVIDER=<name>`.

When `payoutsAvailable()` is true, both office screens grow a **Send by
provider** button next to the manual form — the manual path stays, so a failure
can still be settled by hand. No page changes are needed.

Before choosing a provider, confirm in writing that it offers:

- B2C / send-money to a phone number, with per-transaction limits and fees
- a way to verify a transfer afterwards (status or callback)
- sandbox credentials, so a KSh 1 round trip can be tested first

## Testing a payout path

The manual path can be checked without money moving: create a member, run a
dividend, and record a payout with a fake reference — the status, reference,
audit row and notification all appear. Do that in staging, or delete the rows
afterwards as described in the project notes.
