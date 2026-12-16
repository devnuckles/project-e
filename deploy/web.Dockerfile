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
RUN bun install --frozen-lockfile
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_TELEMETRY_DISABLED=1
WORKDIR /app/apps/web
RUN bun run build

FROM base AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/apps/web/public ./public
COPY --from=build --chown=app:app /app/apps/web/.next/standalone ./
COPY --from=build --chown=app:app /app/apps/web/.next/static ./.next/static
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["bun", "server.js"]
