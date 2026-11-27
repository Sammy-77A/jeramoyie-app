# Legacy import — dry run

Read-only analysis of `grtzpvyr_jeramoyie (2).sql`. Nothing is written to the database.

## Rows found per legacy table

| Legacy table | Rows | Destination |
| --- | ---: | --- |
| `admin_logs` | 33 | `audit_logs` |
| `announcements` | 1 | `announcements` |
| `attendance` | 46 | `attendance` |
| `community_audit_logs` | 27 | `community_audit_logs` |
| `community_customers` | 4 | `community_customers` |
| `community_loan_approvals` | 1 | `community_loan_approvals` |
| `community_loans` | 1 | `community_loans` |
| `community_login_attempts` | 29 | **dropped** (replaced by rate-limit table) |
| `community_pending_registrations` | 1 | **dropped** (staged STK, expired) |
| `community_products` | 5 | `community_products` |
| `community_rate_limits` | 5 | **dropped** (short-lived) |
| `community_savings` | 7 | `community_savings` |
| `community_security_log` | 26 | `community_security_log` |
| `loan_repayments` | 9 | `loan_repayments` (loan_id remapped) |
| `loan_votes` | 14 | `loan_votes` |
| `meeting_minutes` | 2 | `meetings.minutes` |
| `members` | 25 | `members` |
| `normal_loans` | 4 | `loans` (type normal) |
| `normal_savings` | 16 | `normal_savings` |
| `password_resets` | 1 | **dropped** (single-use tokens) |
| `pending_payments` | 19 | `pending_payments` |
| `share_out_history` | 10 | `sharing_out_items` |
| `table_banking_loans` | 2 | `loans` (type table_banking) |
| `table_banking_shares` | 7 | `table_banking_shares` |
| `uwezo_loans` | 1 | `loans` (type uwezo) |
| `weekly_contributions` | 4 | `weekly_contributions` |
| `welfare_contributions` | 6 | `welfare_contributions` |

## Members

- Rows: **25**
- Duplicate phone numbers: 0 
- Duplicate national IDs: 0 
- Missing name / phone / national ID: 0 []
- Roles: {'Chairperson': 1, 'Assistant Chairperson': 1, 'Treasury': 1, 'Secretary': 1, 'Assistant Secretary': 1, 'Organizer': 1, 'Trustee': 1, 'Loan Chairperson': 1, 'Member': 16, 'dev': 1}
- Paid up: 25 · unpaid: 0 · office bearers: 9
- Password hash formats: {'bcrypt ($2y$/$2a$)': 25}
- Phones not in 254XXXXXXXXX / 0XXXXXXXXX shape: 0 []

### `normal_savings`

- Rows: **16** · total in: 55,180.84 · total out: 0.00
- Orphan member references: none
- Members whose computed balance goes negative: none
- Net balance across all rows: 55,180.84

### `table_banking_shares`

- Rows: **7** · total in: 1,196.00 · total out: 0.00
- Orphan member references: none
- Members whose computed balance goes negative: none
- Net balance across all rows: 1,196.00

### `welfare_contributions`

- Rows: **6** · total in: 9,730.00 · total out: 0.00
- Orphan member references: none
- Members whose computed balance goes negative: none
- Net balance across all rows: 9,730.00

### `weekly_contributions`

- Rows: **4** · duplicate (member, week, year): 0
- Statuses: {'paid': 4}

## Loans

### `normal_loans` — 4 row(s)

- Statuses: {'active': 1, 'pending': 1, 'approved': 2}
- Total principal: 222.00 · disbursed: 0.00 · repaid: 0.00
- Orphan members: none
### `table_banking_loans` — 2 row(s)

- Statuses: {'approved': 1, 'pending': 1}
- Total principal: 10,003.00 · disbursed: 0.00 · repaid: 0.00
- Orphan members: none
### `uwezo_loans` — 1 row(s)

- Statuses: {'approved': 1}
- Total principal: 5,000.00 · disbursed: 0.00 · repaid: 0.00
- Orphan members: none

### `loan_repayments` — 9 row(s)

- By loan type: {'normal': 9}
- Repayments pointing at a loan that does not exist: 9 [('normal', '0'), ('normal', '0'), ('normal', '0'), ('normal', '0'), ('normal', '0'), ('normal', '0'), ('normal', '0'), ('normal', '0'), ('normal', '0')]
- Repayment total: 3,927.00
- Loans whose repayments exceed the principal: 0 []
- Loans whose `amount_repaid` disagrees with the sum of their repayments: 0 []
- Non-positive repayment rows: 0 []

### `loan_votes` — 14 row(s)

- Votes on loans that do not exist: 0
- Decisions: {'approve': 10, 'reject': 4}

### `attendance` — 46 row(s)

- Statuses: {'late': 2, 'present': 41, 'absent': 3}
- Distinct meeting dates: 2

## Community book

- Customers: 4 · duplicate phones: none
- `community_savings`: 7 row(s) · orphan customers: []
- `community_loans`: 1 row(s) · orphan customers: []
- `community_loan_approvals`: 1 row(s) · orphan customers: [None]
- `community_withdrawal_requests`: 0 row(s)
- Products: 5

## Findings

**This dump is demo data, not production history.** The signs:

| Symptom | Evidence |
| --- | --- |
| Test-scale loan amounts | normal loans of 2.00, 18.00, 200.00; table banking 3.00 and 10,000.00; uwezo 5,000.00 |
| No loan was ever disbursed | `amount_disbursed = 0.00` on all 7 loans, yet balances are set |
| Broken foreign key everywhere | all 9 repayments have `loan_id = 0` (the legacy `$type . "_loans"` bug) for 3,927.00 |
| Impossible savings figures | member 10 has four deposits of 10,000.00 on one day plus 20,000.00; weekly contribution of 10,000.00 |
| Invalid dates | three savings rows dated `0000-00-00` |
| Stale running balances | `balance_after` 0.00 in the middle of a 2,000.00 balance |
| Duplicate rows | two 10,000.00 deposits share the reference `CASH-1772447400` |
| Empty sharing-out | `share_out_history` has 10 rows but `sharing_out` has none |
| Test-named accounts | roles include a member called "dev" |

What is usable: **25 member accounts** (all bcrypt hashes, all paid, no duplicate
phone or national ID, 9 office bearers including the user's own number), one
announcement, and the community book scaffolding (4 customers, 5 products).

## Recommendation

Do **not** import money rows. Import accounts only:

1. Members: name, national ID, phone, email, bcrypt hash, role, `is_admin`,
   `paid`, status, joined date. Skip anyone whose phone already exists.
2. Announcement and meeting minutes.
3. Community customers and products (no savings, loans or repayments).

The ledger starts empty and in balance, which is honest: there is no trustworthy
money history in the dump to carry over. Anything the group actually collected
since the old host went down has to be entered once, at the first meeting, as a
normal opening entry.

`scripts/import-legacy.mjs` implements exactly that. It is dry-run by default;
`--apply` writes the accounts.

## What this means

Fill this in after the numbers above are reviewed:

1. Every legacy `members` row has a matching Postgres row keyed by phone.
2. Savings/shares/welfare balances are recomputed from the transaction rows, not trusted from the old summary columns.
3. The three legacy loan tables collapse into `loans`, so repayment `loan_id`s must be remapped in the same pass.
4. Staging, rate-limit, reset-token and derived-summary tables are deliberately not imported.
