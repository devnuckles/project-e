# Changelog

All notable changes to Queen's Export. Format: Keep a Changelog. Versions: semantic.

## [Unreleased]
### Added
- Project starter: PRD, skills, agents and standards.
- `brand/` folder: brand kit, mockups and the brand guide, moved in from the client workspace so they live inside the project.
- `apps/web` skeleton: Next.js App Router, TypeScript, Tailwind, brand tokens and fonts wired up, favicon/manifest/header logo from the brand kit, a placeholder home page, and a `formatTaka` currency helper with tests.
- `apps/api` skeleton: Express app with a `/health` endpoint, `node-pg-migrate` wired up (no migrations yet), and a test for `/health`.
- Root `README.md`, `.gitignore`, and `apps/web/.env.example` / `apps/api/.env.example` for local development.

### Changed
- Brand-kit path references in `AGENTS.md` and `.claude/skills/queens-export-dev/SKILL.md` now point at `brand/brand-kit/`.
- `web/` and `api/` moved under `apps/` (`apps/web/`, `apps/api/`); updated every reference in both Dockerfiles, `.github/workflows/ci.yml`, `AGENTS.md`, `deploy/VPS-SETUP.md` and the root `README.md`.

### Removed
- Duplicate root-level PRD and the starter-pack zip, archived under `_archive/` (superseded by `docs/PRD.md`, which is unchanged).

### Known issues
- `apps/web` and `apps/api` each carry a handful of dev-dependency-only vulnerabilities (vitest's transitive `tinypool`/`vite`, and the api's `node-pg-migrate` → `glob`) that only resolve via a `vitest@5` major bump, which currently hits an unresolved `vite` peer conflict. These packages are dev-only: excluded from `npm audit --omit=dev` in CI and pruned from both Docker images, so there is no production exposure. Revisit when the vitest 5 / vite peer conflict clears upstream.
