/**
 * Run a drizzle-kit command against the local PGlite database.
 *
 * The app itself opens PGlite in-process (see src/db/index.ts), so nothing is listening between commands. drizzle-kit
 * only speaks the Postgres wire protocol, so this boots the socket server for the duration of one command and stops it
 * again — which also means the PGlite data directory is never open in two processes at once.
 *
 *   npm run db:local            # drizzle-kit migrate
 *   node scripts/db-local.mjs push
 *   node scripts/db-local.mjs studio
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const command = process.argv[2] ?? "migrate";
const port = Number(process.env.PGLITE_PORT ?? 5433);
const dataDir = process.env.PGLITE_DIR ?? ".pglite-data";

const db = await PGlite.create(dataDir);
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 10 });

try {
  await server.start();
} catch (error) {
  const inUse = error instanceof Error && /EADDRINUSE/.test(error.message);
  console.error(
    inUse
      ? `127.0.0.1:${port} is already in use. Stop the process using it (it may be an old pglite-socket server) and retry.`
      : `Could not start the local database: ${error instanceof Error ? error.message : String(error)}`,
  );
  await db.close();
  process.exit(1);
}

console.log(`PGlite on 127.0.0.1:${port} (data: ${dataDir}) — running drizzle-kit ${command}`);

const url = `postgres://postgres:postgres@127.0.0.1:${port}/postgres`;
// Run drizzle-kit's own entry point with node: spawning `npx` needs a shell on Windows and fails with EINVAL otherwise.
const kitBin = fileURLToPath(new URL("../node_modules/drizzle-kit/bin.cjs", import.meta.url));
const child = spawn(process.execPath, [kitBin, command], {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: url },
});

const stop = async () => {
  try {
    await server.stop();
    await db.close();
  } catch {
    /* already gone */
  }
};

const code = await new Promise((resolve) => child.on("exit", resolve));
await stop();
process.exit(typeof code === "number" ? code : 1);
