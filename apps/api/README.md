# api

Backend API, NestJS + TypeScript + Postgres, run on Bun. Part of the `apps/` folder (with `apps/web/` and `apps/admin/`); see `../../README.md` for the full project layout.

Identity (staff login with mandatory TOTP for Owner/Manager, refresh-token rotation with reuse detection, customer phone OTP) is built against `../../specs/auth.md` — see `src/modules/identity/`. Everything else is still a skeleton: `/health` and the migration runner work, but the rest of the feature surface comes from `../../specs/` one at a time, per `../../AGENTS.md`.

## Architecture: DDD, ports and adapters

One Nest module per bounded context under `src/modules/<context>/`, each split into:

- `domain/` — entities, value objects, repository/service *interfaces* (ports). No framework or database imports. `shared/domain/money.ts` is the project's integer-poisha Money type; everything that touches currency uses it, never a raw number.
- `application/` — one class per use case (e.g. `StaffLoginPasswordStep`, `RefreshSession`), orchestrating domain objects through the ports above. This is what the tests in `*.test.ts` exercise, against in-memory fakes in `application/testing/fakes.ts` — no test here talks to a real Postgres.
- `infrastructure/` — adapters: `Pg*Repository` classes implementing the domain's repository ports, `Bun.password`-backed `PasswordHasher` (not the `argon2` npm package — Bun ships argon2id natively, so there's no native-binding/Bun-compatibility risk to manage), `otplib`-backed TOTP, `@nestjs/jwt`-backed tokens.
- `interface/` — Nest controllers, `class-validator` DTOs (also carrying the `@nestjs/swagger` decorators that generate `openapi.json`), and guards (`JwtAuthGuard` re-checks `token_version` against the database on every request — a role change or deactivation invalidates an already-issued, still-unexpired access token immediately; `RolesGuard` enforces `@Roles()`).

`src/modules/shared/` holds what every bounded context needs: `Money`, the append-only `AuditLogRepository` port and its Postgres adapter.

## Commands

Bun, run from the repo root (`bun install`) since this app is one member of a Bun workspace shared with `apps/web`/`apps/admin`/`packages/*`. From `apps/api/`: `bun run dev`, `typecheck`, `lint`, `bun test`, `build`, `migrate` (`node-pg-migrate`, plain SQL/JS files in `migrations/`, expand/migrate/contract — see `../../.claude/skills/queens-export-backend-security/SKILL.md`), `docs:generate`.

## API docs

`docs:generate` boots the Nest app headlessly, writes `openapi.json` from the live DTOs/controllers, then converts it to `postman_collection.json` (via `openapi-to-postmanv2`) — both are committed so they're available without running anything. Regenerate after any change to a route or DTO. `/docs` serves the same OpenAPI document from a running instance (Swagger UI). `/health` is excluded from both on purpose — it's an infra probe, not part of the public API surface.

Needs every variable in `.env.example` set (copy to `.env.local` for local dev — Bun loads it automatically); `ConfigModule` fails fast on boot if one is missing or malformed rather than failing confusingly on the first request that needs it.
