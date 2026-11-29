# Jeramoyie — feature inventory

Everything the legacy PHP application did, mapped to the remaster. This is the
checklist that keeps "nothing is lost" honest.

Legend: **done** = built and verified · **next** = designed, not built yet

## Member portal

| Legacy file(s) | Feature | Remaster route | Status |
|---|---|---|---|
| `signup.php`, `register.php`, `pending_registrations` | Register, pay membership fee, wait for activation | `/register`, `/pending` | done (fee payable by M-Pesa or by the office) |
| `login.php`, `logout.php` | Phone/email + password sign in, role and paid-up gating | `/login`, sign-out action | done |
| `forgot-password.php`, `reset-password.php`, `verify_reset_wait.php` | Token reset flow | `/forgot-password`, `/reset-password` | done (60-minute email token; office can set a password when no email) |
| `profile.php`, `edit_profile.php` | Profile, payout preference | `/profile` | done |
| `savings.php`, `normal_book.php`, `table_banking_book.php` | Two savings books, statement rows | `/savings` | done |
| `request_loan.php`, `loan_request.php` | Apply: normal (2× savings, cap 500k, 12mo), table banking (3mo), uwezo (5k/10k + welfare fee) | `/loans/apply` | done |
| `loan_statement.php` | Per-loan schedule, repayments, balance | `/loans/[id]` | done |
| `welfare.php`, `welfare_book.php`, `process_welfare.php` | Welfare contributions and claims (death/emergency) | `/welfare` | done |
| `cast_vote.php` | Members vote on pending loans | `/loans/vote` | done (2/3 native threshold, Loan Chairperson instant) |
| `events.php` | Public events list, posted by the office | `/events`, `/admin/events` | done (meetings appear there automatically) |
| `constitution.html` | Society constitution page, printable | `/constitution` | done (figures match what the code enforces) |
| `pending_payments`, `process_payment.php`, `process_deposit.php`, `check_payment.php`, `callback_handler.php` | M-Pesa STK Push for savings, welfare, shares, weekly, repayments + idempotent callback | `/api/payments/webhook/[provider]` | done (PayHero adapter shipped; Daraja needs keys) |
| `notifications` table, `NotificationService` | In-app notifications, mirrored to email | dashboard panel + `notify()` | done |

## Admin console

| Legacy file(s) | Feature | Remaster route | Status |
|---|---|---|---|
| `admin_dashboard.php` | Group totals, membership, arrears | `/admin` | done |
| `admin_members.php`, `admin_member_profile.php` | Member list, edit member, mark paid | `/admin/members` | done |
| `admin_loans.php` | Approve/reject, 2/3 vote threshold, Loan Chairperson instant approval | `/admin/loans` | done |
| `admin_finance.php` | Record deposits, withdrawals, repayments | `/admin/finance` | done |
| `admin_welfare.php` | Approve and pay welfare claims | `/admin/welfare` | done |
| `admin_attendance.php`, `attendance`, `meeting_attendance` | Meeting registers, apologies | `/admin/attendance` | done |
| `admin_announcements.php` | Post announcements with priority | `/admin/announcements` | done |
| `admin_sharing.php`, `sharing_normal_process.php`, `sharing_table_process.php` | Yearly dividend run, M-Pesa B2C payouts, reinvest option | `/admin/sharing` (+ payout queue) | done |
| `admin_audit_log.php`, `admin_logs` | Admin action audit trail | `/admin/audit` | done |
| `meetings`, `meeting_minutes` | Schedule meetings, agenda, minutes with revision history, chairperson/secretary of record | `/admin/meetings`, `/admin/meetings/[id]` | done |

## Community credit book

| Legacy file(s) | Feature | Remaster route | Status |
|---|---|---|---|
| `community/register.php`, `login.php`, `forgot-password.php` | Customer self-service accounts | `/community/*` | done |
| `community/dashboard.php`, `savings.php`, `apply-loan.php`, `transactions.php` | Customer dashboard, deposits, loans, history | `/community` | done |
| `community/download-statement.php` | PDF statement | `/community/statement` | done |
| `community/admin/*` | Customers, products, loan approvals, reports, withdrawals | `/admin/community` | done |

## System

| Legacy file(s) | Feature | Remaster | Status |
|---|---|---|---|
| `cron_penalty_processor.php` | 10% penalty after 3 months | `/api/cron/penalties` | done |
| `cron_reminder.php` | Weekly reminder mailer | `/api/cron/reminders` | done (weekly cadence, see `docs/CRON.md`) |
| `b2c_*`, `mpesa_b2c_engine.php` | B2C disbursement for dividends/welfare | `lib/mpesa/daraja.ts` (STK + B2C) | done (B2C needs keys) |
| `community_rate_limits`, `login_attempts` | Throttling | `rate_limits`, `login_attempts` | done (login) |
| `admin_logs`, `community_audit_logs`, `security_log` | Audit and security trails | same tables | partial (every office action logged; legacy security_log has no reader) |

## Deliberate corrections to legacy behaviour

1. **One loans table** instead of `normal_loans` / `table_banking_loans` / `uwezo_loans`. The old code built table names by string concatenation and repeated approval/repayment logic three times; repayments only ever updated the normal book.
2. **Repayments carry `loan_id`.** Previously a repayment recorded `loan_type` only (and sometimes not even that), so balances drifted.
3. **Penalties apply to every product** — the cron skipped uwezo unless the row also existed in the normal table.
4. **Phones are normalised** to `2547XXXXXXXX` on write, killing duplicate accounts.
5. **Money is `numeric(14,2)`**, never floats.
6. **Views replaced by queries** (`getMemberSummary`) so balances cannot disagree with the tables.
7. **Sessions are server-side rows**, not PHP session files, and logins are rate limited.
8. **Registration is idempotent**: retrying STK Push reuses the pending row instead of creating duplicates.
