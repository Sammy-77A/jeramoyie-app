import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": at("./src"),
      // Next turns this into an empty module; tests need the same treatment.
      "server-only": at("./tests/stubs/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // PGlite is one process per data directory. A single thread keeps every
    // test file on the same open instance instead of racing for the lock.
    pool: "threads",
    poolOptions: { threads: { singleThread: true } },
    isolate: false,
    fileParallelism: false,
    globalSetup: ["./tests/global-setup.ts"],
    env: {
      DATABASE_URL: "pglite:./.pglite-test",
      PGLITE_DIR: "./.pglite-test",
      SESSION_SECRET: "test-session-secret-0123456789abcdef",
      PAYMENT_PROVIDER: "payhero",
      APP_URL: "http://localhost:3000",
    },
  },
});
