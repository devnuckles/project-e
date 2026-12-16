# web

Storefront and admin, Next.js App Router + TypeScript + Tailwind. Part of the `apps/` folder (with `apps/api/`); see `../../README.md` for the full project layout. This is a skeleton: it runs, builds and deploys, but has no product features yet — those come from `../../specs/` one at a time, per `../../AGENTS.md`.

- `src/app/` — routes (App Router). Server Components by default; add `"use client"` only where needed.
- `src/app/globals.css` — brand tokens as CSS variables and Tailwind layer. Colours and fonts also live in `tailwind.config.ts`.
- `public/` — favicons, manifest and header logo copied from `../../brand/brand-kit/`. If the brand kit changes, re-copy from there; don't hand-edit these.

Package manager and test runner: Bun (`bun install`, `bun run dev`, `typecheck`, `lint`, `bun test`, `build`). `output: 'standalone'` in `next.config.mjs` is required by `../../deploy/web.Dockerfile`.
