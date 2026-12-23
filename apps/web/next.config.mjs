import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Required by deploy/web.Dockerfile, which copies .next/standalone.
  output: "standalone",
  images: {
    formats: ["image/avif", "image/webp"],
    // Product photo hosts. Object storage isn't wired yet (specs/catalog.md
    // #6 names Backblaze B2 or Cloudflare R2, not yet picked/deployed) —
    // today's stand-in (LoggingMediaStorage) never returns a real http(s)
    // URL, so ProductImage (apps/web/src/components/product-image.tsx)
    // treats non-http(s) URLs as "no photo yet" rather than passing them to
    // next/image. Add the real production CDN hostname here once object
    // storage is chosen; the two below just cover its most likely shapes
    // plus local dev.
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "https", hostname: "*.r2.dev" },
      { protocol: "https", hostname: "*.backblazeb2.com" },
    ],
  },
  // Workspace package resolved as TypeScript source, not pre-built.
  transpilePackages: ["@queens-export/shared"],
  // Point tracing at the Bun workspace root, not this app's own folder.
  // Bun hoists shared deps (next, react, ...) to the workspace root
  // node_modules — pinning the trace root to apps/web itself meant the
  // tracer couldn't see above its own folder and silently dropped those
  // hoisted packages from .next/standalone, crashing at runtime with
  // "Cannot find module 'next'". deploy/web.Dockerfile preserves the
  // resulting apps/web/ nesting (not flattened) to match.
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  // docs/security.md. Not a full script-src lockdown (Next.js inline
  // bootstrap scripts would need a nonce/hash setup not in place yet) — just
  // the headers that are safe to add without risking a regression nobody can
  // browser-test from here.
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
