import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // PGlite loads WASM and reads files through `new URL(..., import.meta.url)`. Bundling it rewrites that URL into a
  // foreign `URL` class, and Node's fs then rejects it ("Received an instance of URL"). Keep it, and the Postgres
  // driver, out of the server bundle so they run from node_modules.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  turbopack: { root: __dirname },
  async redirects() {
    // Whatever people type, land on the real form.
    const aliases: Array<[string, string]> = [
      ["/signin", "/login"],
      ["/sign-in", "/login"],
      ["/log-in", "/login"],
      ["/login/member", "/login"],
      ["/signup", "/register"],
      ["/sign-up", "/register"],
    ];
    return aliases.map(([source, destination]) => ({
      source,
      destination,
      permanent: false,
    }));
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=15552000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
