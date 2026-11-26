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
  onnotice: () => {},
});

export const db = drizzle(client, { schema });
export { client as sql, schema };
export type Database = typeof db;
