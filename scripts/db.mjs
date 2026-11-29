/**
 * One connection helper for the dev scripts.
 *
 * The app opens PGlite in-process (src/db/index.ts), so a script that wants the same data does too — no daemon, no
 * port. A remote `DATABASE_URL` (Neon) still goes through postgres.js.
 *
 * The returned function behaves like the postgres.js client the scripts used before:
 *
 *   const sql = await connect();
 *   await sql`select 1`;
 *   await sql`insert into t (a, b) values (${a}, ${sql`now()`})`;   // nested fragment
 *   await sql.unsafe(text, params);
 *   await sql.end();
 */
import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";

const url = process.env.DATABASE_URL ?? "";
const isLoopback = /^postgres(ql)?:\/\//.test(url) && /(localhost|127\.0\.0\.1|\[::1\])/.test(url);
const useLocal = !url || url.startsWith("pglite:") || isLoopback;
const dataDir =
  process.env.PGLITE_DIR ?? (url.startsWith("pglite:") ? url.slice("pglite:".length) || ".pglite-data" : ".pglite-data");

/**
 * Turn a template into `text` + `params`, inlining nested fragments the way postgres.js does and renumbering their
 * placeholders so `$1` inside a fragment becomes the right index in the outer statement.
 */
function flatten(strings, values) {
  let text = strings[0];
  const params = [];
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (value && value.__sqlFragment) {
      const offset = params.length;
      params.push(...value.values);
      text += value.text.replace(/\$(\d+)/g, (_, n) => `$${offset + Number(n)}`);
    } else {
      params.push(value);
      text += `$${params.length}`;
    }
    text += strings[i + 1];
  }
  return { text, params };
}

export async function connect() {
  if (!useLocal) {
    return postgres(url, {
      prepare: false,
      ssl: /sslmode=disable/.test(url) ? false : "require",
      max: 1,
    });
  }

  const db = await PGlite.create(dataDir);

  const run = async (text, params) => {
    try {
      return (await db.query(text, params)).rows;
    } catch (error) {
      // Name the statement: PGlite's own message rarely says which insert failed.
      throw new Error(`${error instanceof Error ? error.message : String(error)}\n  query: ${text.replace(/\s+/g, " ").trim()}`);
    }
  };

  const sql = (strings, ...values) => {
    const { text, params } = flatten(strings, values);
    // Thenable, so `await sql\`...\`` runs it, while a nested fragment stays inspectable.
    return {
      __sqlFragment: true,
      text,
      values: params,
      then: (onFulfilled, onRejected) => run(text, params).then(onFulfilled, onRejected),
    };
  };

  sql.unsafe = async (text, params = []) => run(text, params);
  sql.end = async () => {
    await db.close();
  };
  return sql;
}

export const backend = useLocal ? "pglite" : "postgres";
