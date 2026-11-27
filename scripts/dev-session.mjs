/**
 * Dev helper: issue a session cookie for a member (by phone) so pages can be
 * checked with curl. Prints only the cookie value.
 *
 *   node scripts/dev-session.mjs 254700000002
 */
import postgres from "postgres";
import { createHash, randomBytes } from "node:crypto";

const url = process.env.DATABASE_URL;
const local = /(^|\/\/)(localhost|127\.0\.0\.1)/.test(url);
const sql = postgres(url, { prepare: false, ssl: local ? false : "require", max: 1 });
const phone = process.argv[2];
const kind = process.argv[3] === "customer" ? "customer" : "member";

const rows = kind === "customer"
  ? await sql`select id from community_customers where phone_number = ${phone} limit 1`
  : await sql`select id from members where phone = ${phone} limit 1`;
if (!rows[0]) {
  console.error(`no such ${kind}`);
  process.exit(1);
}

const value = randomBytes(32).toString("base64url");
await sql`insert into sessions (id, user_type, user_id, expires_at)
          values (${createHash("sha256").update(value).digest("hex")}, ${kind}, ${rows[0].id}, now() + interval '2 hours')`;

console.log(value);
await sql.end();
