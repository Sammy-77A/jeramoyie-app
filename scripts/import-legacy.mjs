/**
 * Import legacy accounts from the MySQL dump into Postgres.
 *
 * Dry run (default) prints what would happen and writes nothing:
 *   node scripts/import-legacy.mjs "C:/path/to/dump.sql"
 *
 * Write:
 *   node scripts/import-legacy.mjs "C:/path/to/dump.sql" --apply
 *
 * Only accounts and notices are imported, per docs/legacy-import-report.md:
 * the dump's money rows are demo data with broken loan links, so the ledger
 * starts empty rather than carrying wrong balances.
 */
import { readFileSync } from "node:fs";
import postgres from "postgres";

const path = process.argv[2];
const apply = process.argv.includes("--apply");
if (!path) {
  console.error('usage: node scripts/import-legacy.mjs <dump.sql> [--apply]');
  process.exit(1);
}

/* ── MySQL dump parsing (INSERT statements only) ───────────────────────── */

function parseDump(sql) {
  const tables = new Map();
  const insertRe = /INSERT INTO `([a-z_0-9]+)` \(\s*([^)]*?)\s*\) VALUES\s*/gs;

  for (const match of sql.matchAll(insertRe)) {
    const table = match[1];
    const cols = match[2].split(",").map((c) => c.trim().replaceAll("`", ""));
    let i = match.index + match[0].length;
    const rows = tables.get(table) ?? [];

    while (i < sql.length) {
      while (i < sql.length && /[\s,]/.test(sql[i])) i += 1;
      if (sql[i] !== "(") break;
      i += 1;
      const values = [];
      let token = "";
      let inString = false;

      while (i < sql.length) {
        const ch = sql[i];
        if (inString) {
          if (ch === "\\") {
            const next = sql[i + 1] ?? "";
            token += { n: "\n", r: "\r", t: "\t", 0: "\0" }[next] ?? next;
            i += 2;
            continue;
          }
          if (ch === "'") {
            if (sql[i + 1] === "'") {
              token += "'";
              i += 2;
              continue;
            }
            inString = false;
            i += 1;
            continue;
          }
          token += ch;
          i += 1;
          continue;
        }
        if (ch === "'") {
          inString = true;
          i += 1;
          continue;
        }
        if (ch === ",") {
          values.push(token.trim());
          token = "";
          i += 1;
          continue;
        }
        if (ch === ")") {
          values.push(token.trim());
          i += 1;
          break;
        }
        token += ch;
        i += 1;
      }

      const row = {};
      cols.forEach((col, index) => {
        const raw = values[index];
        row[col] = raw === undefined || raw === "" || raw.toUpperCase() === "NULL" ? null : raw;
      });
      rows.push(row);
      if (sql[i] !== ",") break;
      i += 1;
    }

    tables.set(table, rows);
  }

  return tables;
}

/* ── normalisation ─────────────────────────────────────────────────────── */

function normalisePhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("254")) return digits;
  if (digits.length === 10 && digits.startsWith("0")) return `254${digits.slice(1)}`;
  if (digits.length === 9) return `254${digits}`;
  return null;
}

function sqlDate(value) {
  if (!value) return null;
  const cleaned = String(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned) || cleaned.startsWith("0000")) return null;
  return cleaned;
}

const STATUS = new Set(["active", "inactive", "suspended"]);

function memberRows(dump) {
  const rows = [];
  const skipped = [];

  for (const m of dump.get("members") ?? []) {
    const phone = normalisePhone(m.phone);
    const nationalId = (m.national_id ?? "").trim();
    const hash = (m.password_hash ?? "").trim();

    if (!phone) {
      skipped.push([m.id, m.name, "phone not normalisable"]);
      continue;
    }
    if (!/^\$2[aby]\$/.test(hash)) {
      skipped.push([m.id, m.name, "password hash is not bcrypt"]);
      continue;
    }
    if (!nationalId) {
      skipped.push([m.id, m.name, "missing national ID"]);
      continue;
    }

    rows.push({
      legacyId: Number(m.id),
      name: (m.name ?? "").trim().slice(0, 160),
      nationalId: nationalId.slice(0, 32),
      phone,
      email: m.email ? m.email.trim().slice(0, 190) : null,
      passwordHash: hash,
      role: (m.role ?? "Member").trim().slice(0, 60) || "Member",
      isAdmin: ["1", "true"].includes(String(m.is_admin)),
      isNative: ["1", "true"].includes(String(m.is_native ?? "1")),
      status: STATUS.has(m.status) ? m.status : "active",
      paid: ["1", "true"].includes(String(m.paid ?? "1")),
      joinedDate: sqlDate(m.joined_date) ?? sqlDate(m.created_at) ?? new Date().toISOString().slice(0, 10),
    });
  }

  return { rows, skipped };
}

function announcementRows(dump) {
  return (dump.get("announcements") ?? []).map((a) => ({
    title: (a.title ?? "Notice").trim().slice(0, 200),
    message: (a.message ?? "").trim(),
    priority: ["urgent", "important"].includes(a.priority) ? a.priority : "normal",
  })).filter((a) => a.message.length > 0);
}

/* ── main ──────────────────────────────────────────────────────────────── */

const dump = parseDump(readFileSync(path, "utf8"));
const { rows: members, skipped } = memberRows(dump);
const announcements = announcementRows(dump);

console.log(`${apply ? "APPLY" : "DRY RUN"} · ${path}`);
console.log(`members in dump: ${(dump.get("members") ?? []).length} · importable: ${members.length} · skipped: ${skipped.length}`);
for (const [id, name, reason] of skipped) console.log(`  skip legacy #${id} ${name}: ${reason}`);

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const local = /(^|\/\/)(localhost|127\.0\.0\.1)/.test(url);
const sql = postgres(url, { prepare: false, ssl: local ? false : "require", max: 1 });

try {
  const existing = await sql`select phone, national_id from members`;
  const byPhone = new Map(existing.map((r) => [r.phone, r.national_id]));
  const byId = new Map(existing.map((r) => [r.national_id, r.phone]));

  const toInsert = [];
  const conflicts = [];
  for (const m of members) {
    if (byPhone.has(m.phone)) {
      conflicts.push([m.legacyId, m.name, `phone ${m.phone} already exists`]);
      continue;
    }
    if (byId.has(m.nationalId)) {
      conflicts.push([m.legacyId, m.name, `national ID ${m.nationalId} already exists`]);
      continue;
    }
    toInsert.push(m);
  }

  console.log(`\nmembers already present: ${conflicts.length}`);
  for (const [id, name, reason] of conflicts) console.log(`  keep existing / skip legacy #${id} ${name}: ${reason}`);
  console.log(`\nmembers to insert: ${toInsert.length}`);
  for (const m of toInsert) {
    console.log(
      `  #${String(m.legacyId).padStart(2)} ${m.name.padEnd(22)} ${m.phone}  ${m.role.padEnd(22)} ${m.paid ? "paid" : "unpaid"}${m.isAdmin ? " · admin" : ""}`,
    );
  }

  const noticesExisting = await sql`select title from announcements`;
  const titles = new Set(noticesExisting.map((r) => r.title));
  const notices = announcements.filter((a) => !titles.has(a.title));
  console.log(`\nannouncements to insert: ${notices.length}`);
  for (const a of notices) console.log(`  ${a.priority.padEnd(9)} ${a.title}`);

  if (!apply) {
    console.log("\nnothing written. Re-run with --apply to insert these rows.");
  } else {
    let inserted = 0;
    for (const m of toInsert) {
      await sql`
        insert into members (name, national_id, phone, email, password_hash, role, is_admin, is_native, status, paid, joined_date)
        values (${m.name}, ${m.nationalId}, ${m.phone}, ${m.email}, ${m.passwordHash}, ${m.role}, ${m.isAdmin}, ${m.isNative}, ${m.status}, ${m.paid}, ${m.joinedDate})
      `;
      inserted += 1;
    }
    for (const a of notices) {
      await sql`insert into announcements (title, message, priority) values (${a.title}, ${a.message}, ${a.priority})`;
    }
    console.log(`\ninserted ${inserted} members and ${notices.length} announcements`);
  }
} finally {
  await sql.end();
}
