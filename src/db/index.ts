import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
}

/**
 * `prepare: false` keeps the driver compatible with Neon's pooled (pgbouncer)
 * endpoint, and `max` stays small because Render's free instance is one process.
 */
const isLocal = /(^|\/\/)(localhost|127\.0\.0\.1)/.test(connectionString);

const client = postgres(connectionString, {
  prepare: false,
  // Neon's pooler requires TLS; the local PGlite server does not speak it.
  ssl: isLocal ? false : "require",
  max: 5,
  idle_timeout: 20,
  // Recycle before Neon's pooler cuts an idle socket, which arrives as ECONNRESET.
  max_lifetime: 60 * 10,
  connect_timeout: 10,
  onnotice: () => {},
});

export const db = drizzle(client, { schema });
export { client as sql, schema };
export type Database = typeof db;

const RESET = /ECONNRESET|Connection terminated|socket hang up|ETIMEDOUT/i;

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
