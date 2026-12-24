# Queen's Export

Web app for a Bangladesh ladies' export-quality fashion brand: a Bangla/English storefront, an admin panel for stock/orders/couriers, and an AI sales agent on Messenger, Instagram and WhatsApp. Retail first; wholesale is a later phase (R4). See `docs/PRD.md` for the full product plan.

## Layout

```
queens-export/
├── apps/
│   ├── web/          Storefront (Next.js, TypeScript, Tailwind, Bun) — skeleton, features pending specs
│   ├── admin/        Admin panel (Next.js, TypeScript, Tailwind, Bun) — separate app/deploy from web, staff-auth only
│   └── api/          Backend API and workers (NestJS, TypeScript, Bun, Postgres, Redis) — skeleton, features pending specs
├── packages/         Shared code between apps/*, as a Bun workspace (brand tokens, small pure helpers)
├── brand/            Brand kit, usage guide and mockups (source of truth for all visual assets)
│   ├── brand-kit/    Logos, icons, colours, fonts, print and social assets
│   ├── mockups/      Flat illustrated presentation mockups
│   └── README-BRAND-GUIDE.md
├── docs/             PRD (source of truth), TRD, design system, release notes
├── specs/            One file per feature, from specs/_TEMPLATE.md
├── deploy/           Dockerfiles, compose, Caddyfile, deploy and backup scripts, VPS setup
├── .github/workflows/  CI and CD (GitHub Actions)
├── .claude/          Project-level Claude Code agents and skills
├── CLAUDE.md / AGENTS.md  Engineering standard and process, read by Claude Code automatically
├── SETUP.md          Install, daily workflow, release and deploy steps
├── CHANGELOG.md
└── _archive/         Superseded files kept for reference only
```

## Where to start

1. Read `docs/PRD.md` (what to build and why) and `SETUP.md` (how this project runs day to day).
2. Next documents to write, in order: `docs/TRD.md` (architecture, data model, hosting, integrations), then `docs/design-system.md` (tokens, components, page patterns), then the R1 specs in `specs/` (checkout, stock reservation, courier booking, AI agent guardrails first).
3. Only after a spec exists does code go into `apps/web/`, `apps/admin/` or `apps/api/` — see AGENTS.md, "Never start a feature without a spec."

## Run it locally

**Quick way (Windows + Docker in WSL):** `.\dev.ps1` from the repo root. It starts Postgres and the API in Docker, creates the `.env.local` files, and opens the storefront (http://localhost:3000) and admin (http://localhost:3100) with live reload. Use `-Seed` to load demo data and `-RebuildApi` after API changes. The local owner logs in with `owner@queensexport.local` / `DevOwner#2026Local` and no 2FA code. It needs `apps/api/.env` (copy `.env.example` and fill in the secrets).

**Manual way.** Needs Bun, and Postgres + Redis reachable at the addresses in `apps/api/.env.example`.

1. **Install deps** — `bun install` at the repo root (installs all three apps + packages via the Bun workspace).
2. **Database and cache** — point Postgres/Redis at `localhost:5432`/`localhost:6379`, or run throwaway containers:
   ```
   docker run -d --name qe-db -e POSTGRES_USER=qe -e POSTGRES_PASSWORD=qe -e POSTGRES_DB=queens_export_dev -p 5432:5432 postgres:16
   docker run -d --name qe-redis -p 6379:6379 redis:7
   ```
3. **Env files** — copy each app's `.env.example`:
   - `apps/api/.env.example` → `apps/api/.env` (fill in the `JWT_ACCESS_SECRET`/`TOTP_SECRET_ENCRYPTION_KEY`/`OTP_CODE_HASH_SECRET` values — `openssl rand -base64 48` / `openssl rand -hex 32` per the file's own comments)
   - `apps/admin/.env.example` → `apps/admin/.env.local`
   - `apps/web/.env.example` → `apps/web/.env.local`
4. **Migrate the database** — `cd apps/api && bun run migrate`.
5. **Seed the first Owner account** — set `OWNER_EMAIL`/`OWNER_PASSWORD`/`OWNER_PHONE` in `apps/api/.env`, then `bun run seed:owner` (from `apps/api`).
6. **Run the apps** — one line, from the repo root (`bunx` installs `concurrently` on first run):
   - Everything: `bunx concurrently -n api,admin,web -c blue,magenta,green "cd apps/api && bun run dev" "cd apps/admin && bun run dev" "cd apps/web && bun run dev"`
   - Frontends only (api already running, or not needed): `bunx concurrently -n admin,web -c magenta,green "cd apps/admin && bun run dev" "cd apps/web && bun run dev"`

   Or each in its own terminal: `cd apps/api && bun run dev` (http://localhost:4000), `cd apps/admin && bun run dev` (http://localhost:3100), `cd apps/web && bun run dev` (http://localhost:3000).
7. **Verify** — each app has `bun run typecheck`, `bun run lint`, `bun run test`, `bun run build`; run them from inside that app's folder.

## Brand quick reference

Colours (`brand/brand-kit/08-brand-guidelines/colors.json`): Midnight `#1E0B36`, Deep orchid `#D61A7F`, Orchid pink `#FF4FA3` (dark backgrounds only), Violet `#7C3AED`, Petal `#FFF1F7`. Fonts: Plus Jakarta Sans (headings/UI), Inter (body), Hind Siliguri (Bangla), all via `next/font`. UI uses semantic theme tokens; see `docs/design-system.md`. Full rules in `brand/README-BRAND-GUIDE.md` and `.claude/skills/queens-export-dev/SKILL.md`.
