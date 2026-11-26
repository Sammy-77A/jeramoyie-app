import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
