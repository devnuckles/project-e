# Storefront (Next.js, run on Bun). Build from the repo root:
#   docker build -f deploy/web.Dockerfile -t queens-export-web .
# Needs `output: 'standalone'` in apps/web/next.config.*
# syntax=docker/dockerfile:1
FROM oven/bun:1-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

# A Bun workspace lockfile is validated against every member's package.json,
# so `bun install` needs the whole repo present, not just apps/web — there
# is no way to install one workspace member in isolation. The build still
# ends in a slim image: Next's `output: standalone` traces only the files
# apps/web actually needs (see outputFileTracingRoot in its next.config.mjs).
FROM base AS build
COPY . .
# --linker=hoisted: Bun's default "isolated" linker only partially
# materializes some packages under each workspace member's local `.bun`
# store (e.g. `next` ends up with just dist/, no package.json) on this
# image — breaks `next`'s own standalone output at runtime. Hoisted gives a
# classic flat node_modules with real files, which standalone tracing and
# the run stage below both assume.
RUN bun install --frozen-lockfile --linker=hoisted
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_TELEMETRY_DISABLED=1
WORKDIR /app/apps/web
RUN bun run build

FROM base AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
# Next's standalone server.js is written and tested for real Node.js.
# Running it under `bun server.js` hits a Bun-specific module-resolution
# bug where some lazily-required internal next/dist submodules (e.g. the
# devtools error-overlay code) resolve against Bun's global install cache
# path instead of the copied node_modules, which doesn't exist in this
# image and crashes the server. Real Node avoids it entirely.
RUN apk add --no-cache nodejs
RUN addgroup -S app && adduser -S app -G app
# outputFileTracingRoot is the workspace root (see next.config.mjs), so
# .next/standalone already mirrors the monorepo layout: apps/web/server.js
# plus a root node_modules with the hoisted deps (next, react, ...) next to
# it. Keep that nesting as-is instead of flattening it.
COPY --from=build --chown=app:app /app/apps/web/.next/standalone ./
COPY --from=build --chown=app:app /app/apps/web/public ./apps/web/public
COPY --from=build --chown=app:app /app/apps/web/.next/static ./apps/web/.next/static
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "apps/web/server.js"]
