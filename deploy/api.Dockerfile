# Backend API (NestJS, run on Bun). Build from the repo root:
#   docker build -f deploy/api.Dockerfile -t queens-export-api .
# syntax=docker/dockerfile:1
FROM oven/bun:1-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

# See deploy/web.Dockerfile for why this needs the whole repo, not just
# apps/api, to run `bun install` against the one workspace lockfile.
# apps/api itself has no @queens-export/* workspace dependency, but the
# lockfile still covers every member, so `bun install` still needs them
# all present on disk to validate against.
FROM base AS build
COPY . .
# See deploy/web.Dockerfile for why --linker=hoisted is required: Bun's
# default "isolated" linker only partially materializes some packages,
# which also left node-pg-migrate's bin unreachable from WORKDIR apps/api.
RUN bun install --frozen-lockfile --linker=hoisted
WORKDIR /app/apps/api
RUN bun run build

FROM base AS run
ENV NODE_ENV=production PORT=4000
RUN addgroup -S app && adduser -S app -G app
# Workspace node_modules is shared and not pruned per app at this stage —
# the whole tree is still small (NestJS + a handful of deps) and this
# project's low-cost-hosting goal is about VPS $/month, not image MB.
# Revisit with `bun install --filter` pruning if that ever changes.
COPY --from=build --chown=app:app /app/node_modules ./node_modules
COPY --from=build --chown=app:app /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=app:app /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=app:app /app/apps/api/migrations ./apps/api/migrations
# ReleasesService resolves this as `../../docs/releases` relative to its own
# cwd (/app/apps/api), same relative path as in local dev — see
# apps/api/src/modules/releases/releases.service.ts.
COPY --from=build --chown=app:app /app/docs/releases ./docs/releases
WORKDIR /app/apps/api
USER app
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/health >/dev/null || exit 1
CMD ["bun", "dist/main.js"]
