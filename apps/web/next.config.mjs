/** @type {import('next').NextConfig} */
const nextConfig = {
  // Required by deploy/web.Dockerfile, which copies .next/standalone.
  output: "standalone",
  images: {
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
