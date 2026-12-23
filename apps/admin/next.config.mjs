import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Required by deploy/admin.Dockerfile, which copies .next/standalone.
  output: "standalone",
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // Workspace package resolved as TypeScript source, not pre-built.
  transpilePackages: ["@queens-export/shared"],
  // Point tracing at the Bun workspace root — see apps/web/next.config.mjs
  // for why (same reasoning, same Bun workspace).
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  // docs/security.md: staff-only admin panel, never meant to be framed by anyone.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=15552000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

export default nextConfig;
