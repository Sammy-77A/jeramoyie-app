import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { sql as sqlChunk } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Two database backends, one export.
 *
 * - **Local development**: PGlite (Postgres in WASM) opened *in this process*. No socket daemon, no port, nothing to
 *   wedge. It used to run through `@electric-sql/pglite-socket` on 127.0.0.1:5433, but that server pins its internal
 *   queue to "processing" forever when a query rejects — so one killed dev server left every later connection hanging
 *   and surfaced as `write CONNECT_TIMEOUT` on every route that touched the database. The socket is now only used by
 *   `npm run db:local`, which boots it for one migration and stops it again.
 * - **Hosted**: Neon over `postgres.js`, unchanged.
 *
 * `DATABASE_URL` decides: unset, `pglite:...`, or a loopback Postgres URL means in-process PGlite at `PGLITE_DIR`
 * (default `.pglite-data`).
 *
 * Everything is created lazily: `next build` imports route modules in several worker processes, and opening a PGlite
 * data directory more than once at a time aborts. Importing this module therefore touches no files — the first query
 * opens the database, and the instance is kept on `globalThis` so a dev-server reload reuses it.
 */
const connectionString = process.env.DATABASE_URL ?? "";

const isLoopbackPostgres =
  /^postgres(ql)?:\/\//.test(connectionString) && /@?(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(connectionString);
const useLocal = !connectionString || connectionString.startsWith("pglite:") || isLoopbackPostgres;

export const databaseBackend: "pglite" | "postgres" = useLocal ? "pglite" : "postgres";
export const pgliteDir =
  process.env.PGLITE_DIR ??
  (connectionString.startsWith("pglite:") ? connectionString.slice("pglite:".length) || ".pglite-data" : ".pglite-data");

export type Database = PostgresJsDatabase<typeof schema>;

type SqlRunner = {
  (strings: TemplateStringsArray, ...values: unknown[]): Promise<unknown>;
  /** Raw SQL with bound parameters, without going through the query builder. */
  unsafe<T = unknown>(query: string, params?: unknown[]): Promise<T>;
};

const globalForDb = globalThis as typeof globalThis & {
  __fpideDb?: Database;
  __fpideSql?: SqlRunner;
  __fpidePglite?: PGlite;
};

function buildRemote(): { db: Database; sql: SqlRunner } {
  if (globalForDb.__fpideDb && globalForDb.__fpideSql) {
    return { db: globalForDb.__fpideDb, sql: globalForDb.__fpideSql };
  }

  const client = postgres(connectionString, {
    prepare: false,
    // Neon's pooler requires TLS; an explicit sslmode=disable wins for local/self-hosted servers.
    ssl: /sslmode=disable/.test(connectionString) ? false : "require",
    max: 5,
    idle_timeout: 20,
    // Recycle before Neon's pooler cuts an idle socket, which arrives as ECONNRESET.
    max_lifetime: 60 * 10,
    connect_timeout: 10,
    onnotice: () => {},
  });

  const db = drizzlePostgres(client, { schema });
  const sql = ((strings: TemplateStringsArray, ...values: unknown[]) => client(strings, ...(values as never[]))) as unknown as SqlRunner;
  sql.unsafe = async <T,>(query: string, params: unknown[] = []) =>
    (await client.unsafe(query, params as never[])) as unknown as T;
  return { db, sql };
}

function buildLocal(): { db: Database; sql: SqlRunner } {
  if (globalForDb.__fpideDb && globalForDb.__fpideSql) {
    return { db: globalForDb.__fpideDb, sql: globalForDb.__fpideSql };
  }

  const pglite = (globalForDb.__fpidePglite ??= new PGlite(pgliteDir));
  const localDb = drizzlePglite(pglite, { schema });
  // The PGlite drizzle driver has the same query builder surface; the cast keeps one exported type for callers.
  const db = localDb as unknown as Database;
  const sql = (async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const result = await localDb.execute(sqlChunk(strings, ...(values as never[])));
    return (result as { rows?: unknown[] }).rows ?? result;
  }) as SqlRunner;
  sql.unsafe = async <T,>(query: string, params: unknown[] = []) => {
    const result = await pglite.query(query, params);
    return result.rows as T;
  };
  return { db, sql };
}

let built: { db: Database; sql: SqlRunner } | null = null;

function instance(): { db: Database; sql: SqlRunner } {
  if (!built) {
    built = useLocal ? buildLocal() : buildRemote();
    globalForDb.__fpideDb = built.db;
    globalForDb.__fpideSql = built.sql;
  }
  return built;
}

/** `db` opens the database on first property access, never at import time. */
export const db: Database = new Proxy({} as Database, {
  get: (_target, property) => {
    const target = instance().db as unknown as Record<PropertyKey, unknown>;
    const value = Reflect.get(target, property, target);
    return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
  },
  has: (_target, property) => property in (instance().db as unknown as object),
  ownKeys: () => Reflect.ownKeys(instance().db as unknown as object),
  getOwnPropertyDescriptor: (_target, property) =>
    Reflect.getOwnPropertyDescriptor(instance().db as unknown as object, property) ?? { configurable: true, enumerable: true },
});

export const sql: SqlRunner = Object.assign(
  (strings: TemplateStringsArray, ...values: unknown[]) => instance().sql(strings, ...values),
  {
    unsafe: <T,>(query: string, params: unknown[] = []) => instance().sql.unsafe<T>(query, params),
  },
);

export { schema };

/** Closes an in-process PGlite instance; used by scripts and tests, not by the app. */
export const closeDb = async (): Promise<void> => {
  if (useLocal) await globalForDb.__fpidePglite?.close();
};

const RESET = /ECONNRESET|Connection terminated|socket hang up|ETIMEDOUT|CONNECT_TIMEOUT/i;

/**
 * A pooler can drop an idle socket just as a query starts. One retry hides that
 * from page rendering; anything else is thrown straight back.
 */
export async function retryOnReset<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const text = error instanceof Error ? `${error.message} ${String((error as { code?: string }).code ?? "")}` : "";
    if (!RESET.test(text)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 150));
    return run();
  }
}
