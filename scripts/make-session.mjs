/**
 * Verification helper: create a browser session row for a member and print the
 * cookie value, so pages can be checked without driving a browser.
 *
 *   node scripts/make-session.mjs 254712345678
 */
import postgres from "postgres";
import { createHash, randomBytes } from "node:crypto";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const local = /(^|\/\/)(localhost|127\.0\.0\.1)/.test(url);
const sql = postgres(url, { prepare: false, ssl: local ? false : "require", max: 1 });

const phone = process.argv[2];
if (!phone) {
  console.error("usage: node scripts/make-session.mjs <phone>");
  process.exit(1);
}

const rows = await sql`select id, name, is_admin from members where phone = ${phone} limit 1`;
const member = rows[0];
if (!member) {
  console.error("no member with that phone");
  process.exit(1);
}

const value = randomBytes(32).toString("base64url");
const digest = createHash("sha256").update(value).digest("hex");

await sql`insert into sessions (id, user_type, user_id, expires_at)
          values (${digest}, 'member', ${member.id}, now() + interval '1 hour')`;

console.log(value);
await sql.end();
