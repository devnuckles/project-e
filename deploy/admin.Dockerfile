# Admin panel (Next.js, run on Bun). Build from the repo root:
#   docker build -f deploy/admin.Dockerfile -t queens-export-admin .
# Needs `output: 'standalone'` in apps/admin/next.config.*
# syntax=docker/dockerfile:1
FROM oven/bun:1-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

# See deploy/web.Dockerfile for why this needs the whole repo, not just
# apps/admin, to run `bun install` against the one workspace lockfile.
FROM base AS build
COPY . .
# See deploy/web.Dockerfile for why --linker=hoisted is required here.
RUN bun install --frozen-lockfile --linker=hoisted
ARG NEXT_PUBLIC_ADMIN_URL
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_ADMIN_URL=$NEXT_PUBLIC_ADMIN_URL NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_TELEMETRY_DISABLED=1
WORKDIR /app/apps/admin
RUN bun run build

FROM base AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
# See deploy/web.Dockerfile for why this runs under real Node, not bun, and
# why the apps/admin/ nesting is preserved instead of flattened.
RUN apk add --no-cache nodejs
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/apps/admin/.next/standalone ./
COPY --from=build --chown=app:app /app/apps/admin/public ./apps/admin/public
COPY --from=build --chown=app:app /app/apps/admin/.next/static ./apps/admin/.next/static
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "apps/admin/server.js"]
