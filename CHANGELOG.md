# Changelog

All notable changes to Queen's Export. Format: Keep a Changelog. Versions: semantic.

## [Unreleased]
### Added
- Project starter: PRD, skills, agents and standards.
- `brand/` folder: brand kit, mockups and the brand guide, moved in from the client workspace so they live inside the project.
- `apps/web` skeleton: Next.js App Router, TypeScript, Tailwind, brand tokens and fonts wired up, favicon/manifest/header logo from the brand kit, and a placeholder home page.
- `apps/admin` skeleton: a second, separate Next.js app for the staff admin panel — not a route inside `apps/web`. The storefront takes far more traffic and must ship no admin code or admin-only data in its client bundle; the admin panel is low-traffic, always behind staff auth, and deploys, scales and rolls back on its own. Noindexed (`robots: index/follow: false` plus an `X-Robots-Tag` header from Caddy), runs on port 3100 in development.
- `packages/` Bun workspace shared by both frontends: `@queens-export/tokens` (the Tailwind preset — brand colours and font families, defined once) and `@queens-export/shared` (small framework-free helpers, starting with the `formatTaka` currency formatter and its tests).
- `specs/checkout.md`, `specs/stock-reservation.md`, `specs/courier-booking.md`, `specs/ai-agent-guardrails.md` and `specs/auth.md` — the R1 specs, written against `specs/_TEMPLATE.md`.
- `apps/api` rebuilt on NestJS + Bun, structured as DDD/ports-and-adapters (one module per bounded context: `domain/`, `application/`, `infrastructure/`, `interface/`). The Identity bounded context is a full vertical slice of `specs/auth.md`: staff two-step login (password, then mandatory TOTP for Owner/Manager) with backup codes, refresh-token rotation with reuse detection that revokes the whole token family, forced logout on role change via `token_version` (re-checked server-side on every request, not just at token-expiry), customer phone-OTP login, rate limiting, and an append-only audit log. 42 unit tests against in-memory fakes of every port (no test touches a real Postgres). `/health` stays a plain Nest endpoint, excluded from the OpenAPI/Postman docs on purpose.
- `apps/api` migrations for `staff_accounts`, `refresh_tokens`, `customer_otp_codes` and `audit_log` (the last three tables revoke UPDATE/DELETE at the grant level — same append-only precedent as `specs/stock-reservation.md`'s stock ledger).
- `apps/api/openapi.json` and `apps/api/postman_collection.json`, generated from the live DTOs/controllers via `bun run docs:generate` (`@nestjs/swagger` + `openapi-to-postmanv2`) and committed so they're available without running anything.
- Root `README.md`, `.gitignore`, root `package.json` (Bun workspace root), and `.env.example` files for local development.
- `specs/catalog.md` — the R1 Catalog spec (products, size/colour variants, media, size charts, a brand-name guard shared with the future AI agent, publish gating and scheduling).
- `apps/api`'s Catalog bounded context, a full vertical slice of `specs/catalog.md`: products with bilingual title/description/fit/fabric/care/QC fields, the six fixed R1 categories (seeded in Bangla and English), size+colour variants with globally-unique SKUs and poisha pricing, reusable size charts, product images/video with ordering, draft/published/scheduled publish states with a publish-readiness gate and a scheduled-publish job, and an editable blocked-brand-term list reused by the future AI agent. Storefront reads (categories, listing with filters, product detail) are public; writes are staff-only and role-gated (`owner`/`manager`/`content_editor` for most catalog data, `owner`/`manager` only for the blocked-term list, matching the PRD's permissions table). 75 unit tests against in-memory fakes (33 new). Two deliberate stand-in adapters pending later bounded contexts: `LoggingMediaStorage` (no object storage wired yet — logs and drops the bytes instead of silently faking a successful upload) and `UnknownVariantStockReader` (always reports unknown stock until Inventory exists); `DeactivateVariant` currently allows deactivation unconditionally for the same reason — fails open rather than blocking every deactivation forever on a check that has no real data yet.
- `apps/api` migrations for `categories`, `size_charts`, `products`, `product_variants`, `product_images` and `blocked_brand_terms`.

### Changed
- Brand-kit path references in `AGENTS.md` and `.claude/skills/queens-export-dev/SKILL.md` now point at `brand/brand-kit/`.
- `web/` and `api/` moved under `apps/` (`apps/web/`, `apps/api/`); updated every reference in both Dockerfiles, `.github/workflows/ci.yml`, `AGENTS.md`, `deploy/VPS-SETUP.md` and the root `README.md`.
- `apps/web` migrated to Bun: package manager, test runner (dropped Vitest for `bun test`), Docker image (`oven/bun:1-alpine`) and CI job (`oven-sh/setup-bun`).
- `deploy/docker-compose.prod.yml`, `deploy/Caddyfile`, `deploy/deploy.sh` and `deploy/VPS-SETUP.md` updated for the third app: a new `admin` service/container, a third DNS record and Caddy site block (`ADMIN_DOMAIN`), and `admin` added to the deploy/health-check/rollback steps.
- All three Dockerfiles and `.github/workflows/ci.yml` rewritten for the Bun workspace: `bun install --frozen-lockfile` runs once at the repo root (one lockfile covers every app and package), then each app builds from its own folder. `apps/web` and `apps/admin` pin `outputFileTracingRoot` to their own folder in `next.config.mjs`, so Next's `output: standalone` traces only what each app needs — `@queens-export/shared` is inlined by `transpilePackages` either way — and the Docker image stays as small as before the workspace existed, with no nested standalone output path to account for.
- CI gained an `admin` job (mirrors `web`) and the `api` job moved from Node/npm to Bun, added a Postgres-backed migration step and a `docs:generate` check.

### Removed
- Duplicate root-level PRD and the starter-pack zip, archived under `_archive/` (superseded by `docs/PRD.md`, which is unchanged).
- The stale per-app `apps/web/bun.lock`, superseded by the root workspace lockfile (keeping both was already stale and triggered a Next.js "multiple lockfiles" warning).

### Known issues
- `apps/api`'s production Docker image copies the whole Bun workspace `node_modules` rather than a per-app-pruned one (no `bun install --filter`-based prod-only install yet) — acceptable for now given the dependency tree is still small and the low-cost-hosting goal is VPS $/month, not image MB. Revisit if that changes.
- None of the three Dockerfiles have been build-tested against a real Docker daemon (not installed in this environment) — verified by reading them against the known-working local build output (flat `.next/standalone`, `dist/main.js`, migration file paths) instead. Build them for real before the first deploy.
- Catalog's `openapi.json`/`postman_collection.json` regeneration was deliberately deferred until Inventory also exists, so the docs cover both contexts in one pass.
