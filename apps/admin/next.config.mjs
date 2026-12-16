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
  // Pin file tracing to this app's own folder — see apps/web/next.config.mjs
  // for why (same reasoning, same Bun workspace).
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
};

export default nextConfig;
