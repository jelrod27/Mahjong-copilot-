import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { buildContentSecurityPolicy } from "./lib/csp";

const isDev = process.env.NODE_ENV !== "production";

// One version for the SVG set. Changing any face invalidates the browser cache.
function tileArtVersion() {
  const dir = join(__dirname, "public/tiles/hk");
  const hash = createHash("sha256");
  for (const file of readdirSync(dir).sort()) {
    if (file.endsWith(".svg")) hash.update(file).update(readFileSync(join(dir, file)));
  }
  return hash.digest("hex").slice(0, 16);
}

const artVersion = isDev ? "" : tileArtVersion();

// Only the browser is subject to CSP, so this tracks the client DSN.
// Baked into the routes manifest at build time — changing the env var needs a
// rebuild, not just a restart.
const contentSecurityPolicy = buildContentSecurityPolicy({
  isDev,
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
});

const legacyHost = { type: "host" as const, value: "mahjong-copilot\\.vercel\\.app" };

const nextConfig: NextConfig = {
  env: { TILE_ART_VERSION: artVersion },

  // Playwright uses 127.0.0.1 while dev may show localhost; avoids HMR /_next cross-origin noise.
  allowedDevOrigins: ["127.0.0.1", "localhost"],

  async redirects() {
    // The old Vercel origin owns saved matches, progress and room tickets.
    // Keep its interactive pages, APIs and assets together on that origin.
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www\\.16bitmahjong\\.co" }],
        destination: "https://16bitmahjong.co/:path*",
        permanent: true,
      },
      ...["/", "/about", "/contact", "/credits", "/privacy", "/reference/:path*"].map(source => ({
        source,
        has: [legacyHost],
        destination: "https://16bitmahjong.co" + source,
        permanent: true,
      })),
    ];
  },

  async headers() {
    return [
      ...(artVersion ? [{
        source: "/tiles/hk/:stem.svg",
        has: [{ type: "query" as const, key: "v", value: artVersion }],
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      }] : []),
      {
        source: "/(.*)",
        has: [legacyHost],
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "16bitweather",
  project: "16bit-mahjong",

  // Source map upload auth token
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Upload wider set of client source files for better stack traces
  widenClientFileUpload: true,

  // Proxy route to bypass ad-blockers. This is why connect-src does not need
  // the ingest origin: envelopes post same-origin and Next forwards them.
  tunnelRoute: "/monitoring",

  // Suppress non-CI output
  silent: !process.env.CI,
});
