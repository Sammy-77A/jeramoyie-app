/**
 * Create or promote an office-bearer account.
 *
 *   ADMIN_NAME="Grace Wanjiru" ADMIN_PHONE=0712345678 ADMIN_PASSWORD='…' \
 *     node scripts/create-admin.mjs
 *
 * Without ADMIN_PASSWORD a random one is generated and printed once.
 */
import postgres from "postgres";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const name = process.env.ADMIN_NAME ?? "";
const rawPhone = process.env.ADMIN_PHONE ?? "";
const role = process.env.ADMIN_ROLE ?? "Chairperson";
const email = process.env.ADMIN_EMAIL ?? null;

if (!name || !rawPhone) {
  console.error("Set ADMIN_NAME and ADMIN_PHONE (e.g. 0712345678)");
  process.exit(1);
}

function normalizePhone(input) {
  const digits = input.replace(/[^\d]/g, "");
  if (/^254(7|1)\d{8}$/.test(digits)) return digits;
  if (/^0(7|1)\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^(7|1)\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

const phone = normalizePhone(rawPhone);
if (!phone) {
  console.error("That phone number is not a valid Kenyan number");
  process.exit(1);
}

const password = process.env.ADMIN_PASSWORD ?? randomBytes(9).toString("base64url");
const nationalId = process.env.ADMIN_NATIONAL_ID ?? String(Date.now()).slice(-8);
const isLocal = /(^|\/\/)(localhost|127\.0\.0\.1)/.test(url);

const sql = postgres(url, { prepare: false, ssl: isLocal ? false : "require", max: 1 });
const hash = await bcrypt.hash(password, 12);

const existing = await sql`select id from members where phone = ${phone} limit 1`;
let id;
if (existing.length) {
  id = existing[0].id;
  await sql`update members set password_hash = ${hash}, is_admin = true, role = ${role},
            paid = true, status = 'active' where id = ${id}`;
  console.log(`updated existing member ${id} (${phone}) as ${role}`);
} else {
  const [row] = await sql`
    insert into members (name, national_id, phone, email, password_hash, role, is_admin, is_native, status, paid)
    values (${name}, ${nationalId}, ${phone}, ${email}, ${hash}, ${role}, true, true, 'active', true)
    returning id`;
  id = row.id;
  console.log(`created member ${id} (${phone}) as ${role}`);
}

console.log(`login phone: ${phone}`);
console.log(`password:    ${password}`);
if (!process.env.ADMIN_PASSWORD) console.log("(generated once — change it after signing in)");

await sql.end();
