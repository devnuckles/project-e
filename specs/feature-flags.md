# Spec: Feature flags (Owner-toggleable, runtime, no redeploy)
PRD reference: no single PRD section names this directly — it is infrastructure the PRD implies but never specs out: e.g. "Integrations → Pathao Courier Merchant API, Steadfast Courier API" (`specs/courier-booking.md`) describes two courier partners that will not both be wired up/credentialed at the same time, and "Settings → Payments and couriers" is where the PRD already expects Owner-only operational toggles to live.
Status: draft

## Goal (one sentence)
Let the Owner turn an optional, partner-dependent, or not-yet-fully-configured feature on or off from the admin panel at any time, without a code deploy — starting with "delivery partner" style toggles (e.g. disable Pathao while only Steadfast is credentialed) and reusable by any later feature with the same shape.

## Why this exists now, with nothing using it yet
This project builds one vertical slice at a time and never speculative-builds ahead of a real consumer (see this repo's own DRY-timing precedent: "abstract when the second real consumer appears, not before"). Feature flags are the one deliberate exception: they are cheap, generic, Owner-facing *infrastructure* requested directly by the user ahead of the features that will need it (named example: the future courier/delivery-partner feature, `specs/courier-booking.md`, where Pathao and Steadfast are two independent integrations that will not both go live on day one). Building the toggle mechanism now means `specs/courier-booking.md` (and any later integration-shaped feature) registers a flag instead of inventing its own ad hoc on/off switch.

## Users and permissions
- **Owner only.** No other role (Manager, Order desk, Packer, Support, Content editor) can view or change flags — matches the PRD's existing precedent that integration credentials/settings (e.g. courier API keys) are Owner-only under Settings.
- Same no-JWT-decoding precedent as every other Owner-only admin screen in this project (`specs/staff-management.md`'s `useOwnerGate`): the client doesn't infer the role, it calls the Owner-only `GET /admin/feature-flags` and treats a 403 as "not an Owner."

## Behaviour (numbered, testable)
1. A flag is identified by a stable string **key** (e.g. `courier_pathao`), defined in code by whichever feature needs it — a small, explicit registry (`FEATURE_FLAG_REGISTRY`: key, human-readable label, description, default value) that this feature's backend ships with, starting **empty** (no real flags exist yet; the first entries arrive with `specs/courier-booking.md` or whatever uses this next).
2. `GET /admin/feature-flags` returns every key in the registry, merged with any stored override: `{ key, label, description, enabled, updatedAt, updatedBy }` — `enabled` is the stored DB value if one exists, else the registry's own default. An empty registry returns an empty list (not an error) and the admin screen shows an explicit empty state explaining flags appear here once a feature registers one.
3. `PUT /admin/feature-flags/:key` sets `enabled` for that key. **Only a key already present in the registry can be set** — an unknown key is rejected (this is not a place to invent arbitrary config at runtime; a flag always starts life as a real code-level registration, same spirit as how `STAFF_ROLES`/`ORDER_STATUSES` are closed enums, not free text).
4. Any backend module checks a flag via an injectable reader (`FeatureFlagGate.isEnabled(key): Promise<boolean>`) — if no row exists for that key yet, it returns the registry's own default, never throws, and never silently returns `false` for an unregistered key (that's a programming error — throw in that case, same "fail loud on a code bug, fail safe on missing data" split used elsewhere in this codebase, e.g. `DeactivateVariant`'s unknown-stock-vs-known-stock distinction).
5. Toggling a flag is audit-logged (who, key, before/after, when) — same audit-log repository every other admin mutation in this project already uses.
6. No scheduling, percentage rollout, per-user/per-role targeting, or A/B testing — this is a single global boolean per key, nothing more. Those are explicitly out of scope (see below) until something actually needs them.
7. The admin screen lists every registry flag with its label/description and an on/off toggle; toggling calls `PUT` immediately (no separate "save" step — same pattern as staff role-change confirm-and-apply, except a flag flip is low-risk enough that it does **not** need a confirm dialog, unlike role change/deactivate).

## Data and API (tables, endpoints, events)
**`feature_flags`** (key fields): `key` (text, primary key), `enabled` (bool), `updated_at`, `updated_by` (staff account id, nullable for a pre-seeded/never-touched row). No `label`/`description` column — those live in the code registry, not the database, so the only thing an Owner can change here is the boolean.

**Endpoints:**
| Method & path | Purpose | Auth |
| --- | --- | --- |
| `GET /admin/feature-flags` | List every registered flag, merged with stored overrides | Owner only |
| `PUT /admin/feature-flags/:key` `{ enabled: boolean }` | Set a flag (key must already be in the registry) | Owner only |

**Events:** none new beyond the existing generic audit-log entry (`feature_flags.flag_set`).

## Edge cases and failure paths
- `PUT` with a key not in the registry → 404, no row created, no audit entry.
- Two Owners toggle the same key at nearly the same moment → last write wins (simple `UPSERT`, no optimistic-concurrency guard needed — unlike order/stock transitions, a flag flip has no "lost update" correctness consequence worth the complexity).
- A module calls `isEnabled()` for a key it never registered → throws (a code bug to fix, not a runtime condition to handle gracefully) rather than silently behaving as if the feature were off.
- Database briefly unreachable when a module calls `isEnabled()` → propagates the error same as any other repository call in this codebase; callers decide their own fallback (e.g. "if we can't tell, don't offer the optional feature" is a caller-level decision, not something this port papers over).

## Security notes (authorization, input, abuse)
- Every route requires `JwtAuthGuard` + `RolesGuard` + `@Roles("owner")` — stricter than most admin screens in this project, matching the PRD's existing "Settings → Payments and couriers: Owner-only" precedent.
- `PUT` body is validated (`enabled` must be a boolean) and the `:key` param is checked against the in-memory registry before touching the database — never used to build a dynamic query.
- No secrets live in this table — it is booleans only. Actual integration credentials (e.g. a courier API key) stay wherever that feature's own spec puts them (per `specs/courier-booking.md`: Settings → Payments and couriers), never here.

## Acceptance criteria (checklist)
- [ ] Owner can list every registered flag and see its current effective value (stored override, or default if untouched).
- [ ] Owner can toggle a registered flag on/off and the change is immediately reflected on the next `GET`.
- [ ] Non-Owner roles get 403 on both routes.
- [ ] Toggling an unregistered key is rejected (404), not silently accepted.
- [ ] `FeatureFlagGate.isEnabled()` returns the registry default when no override row exists.
- [ ] `FeatureFlagGate.isEnabled()` throws for a key that isn't in the registry at all.
- [ ] Every toggle is audit logged with the acting Owner's id.

## Test cases
1. List with an empty registry → empty array, no error.
2. List with a registered-but-never-toggled key → returns the registry default as `enabled`.
3. Toggle a registered key → `GET` afterward reflects the new value; audit log has one entry with before/after.
4. Toggle an unregistered key → 404, no row written, no audit entry.
5. Non-Owner (e.g. Manager) calls either route → 403.
6. `isEnabled()` for a never-toggled registered key → returns that key's registry default.
7. `isEnabled()` for an unregistered key → throws.

## Out of scope
- Any UI or backend for the features that will eventually *use* a flag (e.g. actually disabling the Pathao courier-booking button) — that belongs to each consuming feature's own spec (`specs/courier-booking.md` and whatever comes after it). This spec only builds the toggle mechanism itself.
- Percentage rollout, per-role/per-user targeting, scheduled/timed flags, kill-switch auto-rollback, or any analytics on flag usage.
- A UI for *creating* new registry entries at runtime — the registry is code, changed by a deploy like any other code change; only its boolean *value* is runtime-editable.
- Multi-environment flag sync (staging vs. production) — out of scope for a single-VPS R1 deployment.
