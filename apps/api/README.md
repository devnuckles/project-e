# api

Backend API and workers, Node + TypeScript + Postgres + Redis. Part of the `apps/` folder (with `apps/web/`); see `../../README.md` for the full project layout. This is a skeleton: `/health` and the migration runner work, but there are no feature routes yet — those come from `../../specs/` one at a time, per `../../AGENTS.md`.

- `src/app.ts` — builds the Express app (exported, unlistened, for tests).
- `src/server.ts` — starts the HTTP server from `app.ts`. This is what `deploy/api.Dockerfile` runs.
- `migrations/` — plain SQL/JS migrations run by `node-pg-migrate` (`npm run migrate`). Follow expand/migrate/contract (see `../../.claude/skills/queens-export-backend-security/SKILL.md`); never a destructive change in the same release as the code that stops using it.
- `src/db/` — connection pool (to add once the TRD picks the data-access approach: raw `pg`, an ORM, or a query builder).

Scripts: `npm run dev`, `typecheck`, `lint`, `test`, `build`, `migrate`.
