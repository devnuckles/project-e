# admin

Admin panel (stock, orders, couriers, staff), Next.js App Router + TypeScript + Tailwind. Separate app from `apps/web` on purpose: the storefront gets far more traffic and must ship zero admin code or admin-only data in its client bundle; the admin panel is low-traffic, always behind staff auth, and can be deployed, scaled and rate-limited independently. Part of the `apps/` folder; see `../../README.md` for the full project layout. This is a skeleton: it runs, builds and deploys, but has no product features yet — those come from `../../specs/` one at a time, per `../../AGENTS.md`.

- `src/app/` — routes (App Router). Every route under here must sit behind the staff auth guard once `specs/auth.md`'s Identity context ships — there is no public page in this app.
- Not indexed: `robots: { index: false, follow: false }` in the root layout, and nothing here should ever be linked from the public storefront.
- `public/` — favicon, manifest and header logo copied from `../../brand/brand-kit/`. If the brand kit changes, re-copy from there; don't hand-edit these.
- Shares brand tokens (`@queens-export/tokens`) and small pure helpers (`@queens-export/shared`) with `apps/web` via the Bun workspace at the repo root — see `../../packages/`.

Package manager and test runner: Bun (`bun install` at the repo root, `bun run dev`, `typecheck`, `lint`, `bun test`, `build`). Runs on port 3100 in development so it can run alongside `apps/web` (port 3000). `output: 'standalone'` in `next.config.mjs` is required by `../../deploy/admin.Dockerfile`.
