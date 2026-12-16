# web

Customer storefront, Next.js App Router + TypeScript + Tailwind. A separate app from `apps/admin` on purpose — this one takes the bulk of the traffic and must never ship admin code or admin-only data in its client bundle. Part of the `apps/` folder (with `apps/admin/` and `apps/api/`); see `../../README.md` for the full project layout. This is a skeleton: it runs, builds and deploys, but has no product features yet — those come from `../../specs/` one at a time, per `../../AGENTS.md`.

- `src/app/` — routes (App Router). Server Components by default; add `"use client"` only where needed.
- `src/app/globals.css` — brand tokens as CSS variables and Tailwind layer. Colours and fonts also live in `tailwind.config.ts`, which extends the shared preset in `../../packages/tokens/`.
- `public/` — favicons, manifest and header logo copied from `../../brand/brand-kit/`. If the brand kit changes, re-copy from there; don't hand-edit these.
- Shares brand tokens (`@queens-export/tokens`) and small pure helpers (`@queens-export/shared`, e.g. `formatTaka`) with `apps/admin` via the Bun workspace at the repo root.

Package manager and test runner: Bun (`bun install` at the repo root, `bun run dev`, `typecheck`, `lint`, `bun test`, `build`). `output: 'standalone'` in `next.config.mjs` is required by `../../deploy/web.Dockerfile`.
