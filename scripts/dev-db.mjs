/**
 * Local development database: PGlite (Postgres in WASM) exposed over the
 * Postgres wire protocol on 127.0.0.1:5433, so the app connects with the same
 * driver and DATABASE_URL shape it uses against Neon.
 *
 *   node scripts/dev-db.mjs            # start and keep running
 *   DATABASE_URL=postgres://postgres@127.0.0.1:5433/postgres npx drizzle-kit migrate
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const dataDir = process.env.PGLITE_DIR ?? ".pglite-data";
const port = Number(process.env.PGLITE_PORT ?? 5433);

const db = await PGlite.create(dataDir);
// PGlite is single-connection underneath; the server multiplexes up to 10.
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 10 });
await server.start();

console.log(`PGlite listening on 127.0.0.1:${port} (data: ${dataDir})`);

const shutdown = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
