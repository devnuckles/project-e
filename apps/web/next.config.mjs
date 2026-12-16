import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Required by deploy/web.Dockerfile, which copies .next/standalone.
  output: "standalone",
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // Workspace package resolved as TypeScript source, not pre-built.
  transpilePackages: ["@queens-export/shared"],
  // Pin file tracing to this app's own folder, not the Bun workspace root.
  // transpilePackages already inlines @queens-export/shared's source into
  // this app's bundle, so standalone output needs no files from outside
  // apps/web — keeping the output flat at .next/standalone/server.js
  // (not nested under apps/web/), which is what deploy/web.Dockerfile
  // expects.
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
};

export default nextConfig;
