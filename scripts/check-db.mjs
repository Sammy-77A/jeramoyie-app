import postgres from "postgres";
const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5433/postgres";
const isLocal = /(^|\/\/)(localhost|127\.0\.0\.1)/.test(url);
const sql = postgres(url, { prepare: false, ssl: isLocal ? false : "require", max: 1 });
try {
  const tables = await sql`select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1`;
  console.log("tables:", tables.length);
  console.log(tables.map((t) => t.table_name).join(", "));
  const enums = await sql`select count(*)::int as n from pg_type where typtype='e'`;
  const fks = await sql`select count(*)::int as n from information_schema.table_constraints where constraint_type='FOREIGN KEY'`;
  console.log("enums:", enums[0].n, " fks:", fks[0].n);
} catch (e) {
  console.error("ERR", e.message);
} finally {
  await sql.end({ timeout: 5 });
}
