#!/usr/bin/env python3
"""Read-only analysis of the legacy MySQL dump before importing it.

Parses the INSERT statements (no row is written anywhere), then reports what
would land in each Postgres table and which rows would be rejected.

    python scripts/legacy-report.py <dump.sql> > docs/legacy-import-report.md
"""
from __future__ import annotations

import json
import re
import sys
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation

INSERT_RE = re.compile(r"INSERT INTO `([a-z_0-9]+)` \(\s*([^)]*?)\s*\) VALUES\s*", re.S)


def parse_values(text: str, start: int):
    """Yield (row, next_index) for the tuple list starting at `start`."""
    rows = []
    i = start
    n = len(text)
    while i < n:
        while i < n and text[i] in " \r\n\t,":
            i += 1
        if i >= n or text[i] != "(":
            break
        i += 1
        row, i = parse_row(text, i, n)
        rows.append(row)
        while i < n and text[i] in " \r\n\t":
            i += 1
        if i < n and text[i] == ",":
            i += 1
            continue
        break
    return rows, i


def parse_row(text: str, i: int, n: int):
    row = []
    token = []
    in_str = False
    while i < n:
        ch = text[i]
        if in_str:
            if ch == "\\":
                nxt = text[i + 1] if i + 1 < n else ""
                token.append({"n": "\n", "r": "\r", "t": "\t", "0": "\0"}.get(nxt, nxt))
                i += 2
                continue
            if ch == "'":
                if i + 1 < n and text[i + 1] == "'":
                    token.append("'")
                    i += 2
                    continue
                in_str = False
                i += 1
                continue
            token.append(ch)
            i += 1
            continue

        if ch == "'":
            in_str = True
            i += 1
            continue
        if ch in ",":
            row.append(clean(token))
            token = []
            i += 1
            continue
        if ch == ")":
            row.append(clean(token))
            return row, i + 1
        token.append(ch)
        i += 1
    row.append(clean(token))
    return row, i


def clean(token):
    raw = "".join(token).strip()
    if raw == "":
        return None
    if raw.upper() == "NULL":
        return None
    return raw


def load(path: str):
    sql = open(path, encoding="utf-8", errors="replace").read()
    tables: dict[str, list[dict]] = defaultdict(list)
    for m in INSERT_RE.finditer(sql):
        table = m.group(1)
        cols = [c.strip().strip("`") for c in m.group(2).split(",")]
        rows, _ = parse_values(sql, m.end())
        for r in rows:
            if len(r) < len(cols):
                r = r + [None] * (len(cols) - len(r))
            tables[table].append(dict(zip(cols, r)))
    return tables


def dec(v):
    try:
        return Decimal(str(v)) if v not in (None, "") else Decimal(0)
    except (InvalidOperation, ValueError):
        return Decimal(0)


def money(v):
    return f"{dec(v):,.2f}"


def main():
    path = sys.argv[1]
    t = load(path)
    out = []
    w = out.append

    w("# Legacy import — dry run\n")
    w("Read-only analysis of `grtzpvyr_jeramoyie (2).sql`. Nothing is written to the database.\n")

    w("## Rows found per legacy table\n")
    w("| Legacy table | Rows | Destination |")
    w("| --- | ---: | --- |")
    destinations = {
        "members": "`members`",
        "normal_savings": "`normal_savings`",
        "table_banking_shares": "`table_banking_shares`",
        "welfare_contributions": "`welfare_contributions`",
        "welfare_requests": "`welfare_requests`",
        "weekly_contributions": "`weekly_contributions`",
        "normal_loans": "`loans` (type normal)",
        "table_banking_loans": "`loans` (type table_banking)",
        "uwezo_loans": "`loans` (type uwezo)",
        "loan_repayments": "`loan_repayments` (loan_id remapped)",
        "loan_votes": "`loan_votes`",
        "attendance": "`attendance`",
        "meeting_attendance": "`attendance` (duplicate of the above?)",
        "meetings": "`meetings`",
        "meeting_minutes": "`meetings.minutes`",
        "announcements": "`announcements`",
        "admin_logs": "`audit_logs`",
        "sharing_out": "`sharing_out_runs`",
        "share_out_history": "`sharing_out_items`",
        "pending_payments": "`pending_payments`",
        "pending_registrations": "`pending_registrations`",
        "community_customers": "`community_customers`",
        "community_products": "`community_products`",
        "community_loans": "`community_loans`",
        "community_loan_approvals": "`community_loan_approvals`",
        "community_savings": "`community_savings`",
        "community_audit_logs": "`community_audit_logs`",
        "community_security_log": "`community_security_log`",
        "community_pending_registrations": "**dropped** (staged STK, expired)",
        "community_login_attempts": "**dropped** (replaced by rate-limit table)",
        "community_rate_limits": "**dropped** (short-lived)",
        "community_password_resets": "**dropped** (single-use tokens)",
        "password_resets": "**dropped** (single-use tokens)",
        "member_financial_summary": "**dropped** (derived from the ledger)",
        "community_finance_summary": "**dropped** (derived)",
        "loan_repayments (legacy ids)": "**remapped**",
    }
    for table in sorted(set(list(t.keys()) + list(destinations.keys()))):
        rows = len(t.get(table, []))
        if rows == 0 and table not in t:
            continue
        w(f"| `{table}` | {rows} | {destinations.get(table, '*unmapped*')} |")

    # ── members
    members = t.get("members", [])
    w("\n## Members\n")
    w(f"- Rows: **{len(members)}**")
    phones = Counter(m["phone"] for m in members)
    ids = Counter(m["national_id"] for m in members)
    dup_phones = {p: n for p, n in phones.items() if n > 1}
    dup_ids = {i: n for i, n in ids.items() if n > 1}
    w(f"- Duplicate phone numbers: {len(dup_phones)} {dict(list(dup_phones.items())[:5]) if dup_phones else ''}")
    w(f"- Duplicate national IDs: {len(dup_ids)} {dict(list(dup_ids.items())[:5]) if dup_ids else ''}")
    missing = [m["id"] for m in members if not m.get("phone") or not m.get("national_id") or not m.get("name")]
    w(f"- Missing name / phone / national ID: {len(missing)} {missing[:10]}")
    roles = Counter((m.get("role") or "") for m in members)
    w(f"- Roles: {dict(roles)}")
    paid = sum(1 for m in members if str(m.get("paid")) in ("1", "true"))
    admins = sum(1 for m in members if str(m.get("is_admin")) in ("1", "true"))
    w(f"- Paid up: {paid} · unpaid: {len(members) - paid} · office bearers: {admins}")
    hash_kinds = Counter()
    for m in members:
        h = m.get("password_hash") or ""
        hash_kinds["bcrypt ($2y$/$2a$)" if h.startswith("$2") else ("md5 (32 hex)" if re.fullmatch(r"[0-9a-f]{32}", h) else f"other:{h[:6]}")] += 1
    w(f"- Password hash formats: {dict(hash_kinds)}")
    bad_phone = [m["id"] for m in members if m.get("phone") and not re.fullmatch(r"254\d{9}|0\d{9}", m["phone"])]
    w(f"- Phones not in 254XXXXXXXXX / 0XXXXXXXXX shape: {len(bad_phone)} {bad_phone[:10]}")

    # ── savings-ish ledgers
    member_ids = {m["id"] for m in members}

    def ledger(name, positive):
        rows = t.get(name, [])
        per = defaultdict(Decimal)
        orphans = set()
        below_zero = []
        for r in rows:
            mid = r.get("member_id")
            if mid not in member_ids:
                orphans.add(mid)
            amt = dec(r.get("amount"))
            sign = 1 if positive(r) else -1
            per[mid] += sign * amt
            if per[mid] < 0:
                below_zero.append(mid)
        w(f"\n### `{name}`\n")
        w(f"- Rows: **{len(rows)}** · total in: {money(sum(dec(r.get('amount')) for r in rows if positive(r)))} · total out: {money(sum(dec(r.get('amount')) for r in rows if not positive(r)))}")
        w(f"- Orphan member references: {sorted(x for x in orphans if x is not None) or 'none'}")
        w(f"- Members whose computed balance goes negative: {sorted(set(below_zero)) or 'none'}")
        if rows:
            w(f"- Net balance across all rows: {money(sum(per.values()))}")
        return per

    ledger("normal_savings", lambda r: r.get("transaction_type") == "deposit")
    ledger("table_banking_shares", lambda r: r.get("transaction_type") == "share")
    ledger("welfare_contributions", lambda r: True)

    weekly = t.get("weekly_contributions", [])
    wk = Counter((r.get("member_id"), r.get("week_number"), r.get("year")) for r in weekly)
    w("\n### `weekly_contributions`\n")
    w(f"- Rows: **{len(weekly)}** · duplicate (member, week, year): {sum(1 for v in wk.values() if v > 1)}")
    w(f"- Statuses: {dict(Counter(r.get('status') for r in weekly))}")

    # ── loans across the three legacy tables
    w("\n## Loans\n")
    loan_index = {}
    all_loans = []
    for legacy, kind in (("normal_loans", "normal"), ("table_banking_loans", "table_banking"), ("uwezo_loans", "uwezo")):
        rows = t.get(legacy, [])
        w(f"### `{legacy}` — {len(rows)} row(s)\n")
        if not rows:
            continue
        w(f"- Statuses: {dict(Counter(r.get('status') for r in rows))}")
        w(f"- Total principal: {money(sum(dec(r.get('amount')) for r in rows))} · disbursed: {money(sum(dec(r.get('amount_disbursed')) for r in rows))} · repaid: {money(sum(dec(r.get('amount_repaid')) for r in rows))}")
        orphans = [r.get("member_id") for r in rows if r.get("member_id") not in member_ids]
        w(f"- Orphan members: {orphans or 'none'}")
        for r in rows:
            key = (kind, r.get("id"))
            loan_index[key] = r
            all_loans.append((kind, r))
            problems = []
            amt, repaid, bal = dec(r.get("amount")), dec(r.get("amount_repaid")), dec(r.get("balance"))
            disb = dec(r.get("amount_disbursed"))
            if repaid > amt:
                problems.append(f"repaid {money(repaid)} > principal {money(amt)}")
            if bal != disb - repaid and disb:
                problems.append(f"balance {money(bal)} ≠ disbursed {money(disb)} − repaid {money(repaid)}")
            if bal < 0:
                problems.append(f"negative balance {money(bal)}")
            if r.get("status") == "active" and (r.get("due_date") or "") < "2026-01-01":
                problems.append(f"active but due {r.get('due_date')}")
            if problems:
                w(f"  - {kind} #{r.get('id')} (member {r.get('member_id')}): " + "; ".join(problems))

    # ── repayments
    reps = t.get("loan_repayments", [])
    w(f"\n### `loan_repayments` — {len(reps)} row(s)\n")
    by_type = Counter(r.get("loan_type") for r in reps)
    w(f"- By loan type: {dict(by_type)}")
    missing_loan = []
    for r in reps:
        if (r.get("loan_type"), r.get("loan_id")) not in loan_index:
            missing_loan.append((r.get("loan_type"), r.get("loan_id")))
    w(f"- Repayments pointing at a loan that does not exist: {len(missing_loan)} {missing_loan[:10]}")
    w(f"- Repayment total: {money(sum(dec(r.get('amount')) for r in reps))}")
    per_loan = defaultdict(Decimal)
    for r in reps:
        per_loan[(r.get("loan_type"), r.get("loan_id"))] += dec(r.get("amount"))
    over = []
    for key, total in per_loan.items():
        loan = loan_index.get(key)
        if loan and total > dec(loan.get("amount")):
            over.append((key, money(total), money(loan.get("amount"))))
    w(f"- Loans whose repayments exceed the principal: {len(over)} {over[:10]}")
    mismatched = []
    for key, total in per_loan.items():
        loan = loan_index.get(key)
        if loan and dec(loan.get("amount_repaid")) != total:
            mismatched.append((key, money(total), money(loan.get("amount_repaid"))))
    w(f"- Loans whose `amount_repaid` disagrees with the sum of their repayments: {len(mismatched)} {mismatched[:10]}")
    neg = [r.get("id") for r in reps if dec(r.get("amount")) <= 0]
    w(f"- Non-positive repayment rows: {len(neg)} {neg[:10]}")

    # ── votes / attendance / money-in
    votes = t.get("loan_votes", [])
    if votes:
        by = Counter((v.get("loan_type"), v.get("loan_id")) for v in votes)
        w(f"\n### `loan_votes` — {len(votes)} row(s)\n")
        w(f"- Votes on loans that do not exist: {sum(1 for k in by if k not in loan_index)}")
        w(f"- Decisions: {dict(Counter(v.get('vote') for v in votes))}")

    for name in ("attendance", "meeting_attendance"):
        rows = t.get(name, [])
        if rows:
            w(f"\n### `{name}` — {len(rows)} row(s)\n")
            w(f"- Statuses: {dict(Counter(r.get('status') for r in rows))}")
            w(f"- Distinct meeting dates: {len({r.get('meeting_date') for r in rows})}")

    welfare = t.get("welfare_requests", [])
    if welfare:
        w("\n### `welfare_requests`\n")
        w(f"- Rows: {len(welfare)} · requested {money(sum(dec(r.get('amount_requested')) for r in welfare))} · approved {money(sum(dec(r.get('amount_approved')) for r in welfare))}")
        w(f"- Statuses: {dict(Counter(r.get('status') for r in welfare))}")

    sharing = t.get("sharing_out", [])
    if sharing:
        w("\n### `sharing_out`\n")
        w(f"- Rows: {len(sharing)} · total {money(sum(dec(r.get('total_amount')) for r in sharing if r.get('total_amount')))}")

    # ── community
    cust = t.get("community_customers", [])
    w("\n## Community book\n")
    w(f"- Customers: {len(cust)} · duplicate phones: {[p for p, n in Counter(c.get('phone_number') for c in cust).items() if n > 1] or 'none'}")
    cust_ids = {c.get("id") for c in cust}
    for name in ("community_savings", "community_loans", "community_loan_approvals", "community_withdrawal_requests"):
        rows = t.get(name, [])
        w(f"- `{name}`: {len(rows)} row(s)" + (f" · orphan customers: {sorted({r.get('customer_id') for r in rows if r.get('customer_id') not in cust_ids})}" if rows else ""))
    prod = t.get("community_products", [])
    w(f"- Products: {len(prod)}")

    w("\n## What this means\n")
    w("Fill this in after the numbers above are reviewed:\n")
    w("1. Every legacy `members` row has a matching Postgres row keyed by phone.")
    w("2. Savings/shares/welfare balances are recomputed from the transaction rows, not trusted from the old summary columns.")
    w("3. The three legacy loan tables collapse into `loans`, so repayment `loan_id`s must be remapped in the same pass.")
    w("4. Staging, rate-limit, reset-token and derived-summary tables are deliberately not imported.")

    print("\n".join(out))


if __name__ == "__main__":
    main()
