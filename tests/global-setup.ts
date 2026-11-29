import { rmSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

/**
 * Builds a throwaway database once, before any worker starts: the same schema
 * the app ships, applied by the same migration files. Nothing is stubbed, so a
 * broken migration fails the test run the way it would fail a deploy.
 */
export default async function setup() {
  const dir = "./.pglite-test";
  rmSync(dir, { recursive: true, force: true });

  const client = new PGlite(dir);
  await migrate(drizzle(client, {}), { migrationsFolder: "./drizzle" });
  await client.close();
}
