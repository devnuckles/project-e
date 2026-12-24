# Spec: Home page layout control
PRD reference: docs/PRD.md "Home page" (R1, untagged): "current drop, six categories..., a trust strip..., new arrivals and best sellers." Not itself a named PRD line item beyond that fixed section list — this spec adds admin control over which of those sections show and in what order, at the owner's request, following the same "admin-manageable, code-registry-backed" pattern as banners/message-templates/feature-flags.
Status: built

## Goal (one sentence)
Let an Owner/Manager/Content-editor turn a home-page section on or off and reorder the sections, without a code change or redeploy — the hero itself is already admin-managed via banners (`specs/merchandising.md` #5-7); this is the one piece of the home page that wasn't: which sections appear, and in what order.

## Users and permissions
- **Owner, Manager, Content-editor** (`/admin/content/home-layout`): same role set as banners (`CONTENT_ROLES` in `content-admin.controller.ts`) — read and reorder/toggle.
- **Storefront visitor**: no auth, reads the resulting order via a public endpoint, same as `GET /content/banners/active`.

## Behaviour (numbered, testable)
1. A fixed, code-defined **registry** (`HOME_SECTION_REGISTRY`, mirrors `FEATURE_FLAG_REGISTRY`/`CREDENTIAL_REGISTRY`) lists every section the home page can render: `hero`, `trust_strip`, `categories`, `new_arrivals`, `best_sellers` — the exact five from the PRD's own "Home page" bullet, in that order. A section only exists once it's in this list.
2. A single settings row always exists conceptually (same "always-readable, sparse until touched" shape as `store_settings`/`tracking_settings`): `GET /admin/content/home-layout` and the public `GET /content/home-layout` both return the full registry, in registry order, every section `enabled: true`, until an Owner/Manager/Content-editor saves a change — i.e. today's hardcoded behavior is the default, unchanged until someone touches this screen.
3. `PUT /admin/content/home-layout { sections: [{ key, enabled }, ...] }` **replaces the whole order in one call** (full-replace, not a partial merge) — same shape and reasoning as `ReorderBanners`' `orderedBannerIds`: a section order is one indivisible list, not a set of independently-patchable fields, so there's no "merge onto existing" step that could silently drop or duplicate a section.
4. The body must contain **every** registry key exactly once (order = the array order, `enabled` per entry) — a missing key, an unknown key, or a duplicate key is rejected (400) rather than silently dropping/duplicating a section from the live home page.
5. `apps/web`'s home page fetches this order server-side, maps each enabled key to its already-existing component (`HomeHero`, `TrustStrip`, `CategoryGrid`, two `ProductRail`s), and renders only the enabled ones, in the returned order. A fetch failure falls back to the registry's own default order/enabled-ness (same best-effort, fail-open precedent as the page's existing categories/banners/products fetches).
6. `hero` cannot be meaningfully "reordered" relative to itself, but it CAN be disabled or moved — if disabled, the page simply starts at the next enabled section; no special-casing in the renderer beyond "map and filter."
7. Every save is audit logged with the full before/after section list.

## Data and API (tables, endpoints, events)
**`home_layout_settings`** — singleton row (`singleton boolean primary key default true check (singleton)`, same idiom as `store_settings`): `sections` (`jsonb`, not null, default `'[]'` — an ordered array of `{ key: string, enabled: boolean }`), `updated_at`, `updated_by`.

| Method & path | Purpose | Auth |
| --- | --- | --- |
| `GET /admin/content/home-layout` | Read the current section order/enabled state | Owner, Manager, Content-editor |
| `PUT /admin/content/home-layout` | Full-replace the section order/enabled state | Owner, Manager, Content-editor |
| `GET /content/home-layout` | Same read, no auth — for the storefront | None |

**Events:** audit log `content.home_layout_updated`, entityType `home_layout_settings`, entityId `"singleton"`, before/after = the full section array.

## Edge cases and failure paths
- Nothing ever saved → both GETs return the full registry, in registry order, all `enabled: true` — never 404s, never an empty page.
- `PUT` body missing a registry key, naming an unknown key, or repeating a key → 400 `VALIDATION`, nothing written, no audit entry.
- `GET /content/home-layout` unreachable from `apps/web` (network error, API down) → the home page renders with the registry's own default order rather than an empty/broken page.
- Every section disabled at once → a legal, if unusual, state (an empty `<main>`); not specially prevented, same "admin is trusted" precedent as `tracking_settings`' `trackingEnabled` toggle.

## Security notes (authorization, input, abuse)
- `JwtAuthGuard` + `RolesGuard` + explicit `@Roles(...CONTENT_ROLES)` on the admin controller, matching `ContentAdminController`'s existing banners guard exactly.
- The public read exposes only section keys/enabled booleans — no PII, no secret, nothing beyond what's already visible by loading the home page itself.
- `:key` values are validated against the in-memory registry before any write — never used to build a dynamic query (there is none; this is a single JSONB column).

## Acceptance criteria (checklist)
- [x] Owner/Manager/Content-editor can read and reorder/toggle home sections; a third role gets 403.
- [x] `GET /content/home-layout` requires no auth.
- [x] Nothing-ever-saved state returns the full registry, default order, all enabled — never 404.
- [x] A `PUT` missing/duplicating/unknown-keying a registry entry is rejected, nothing written.
- [x] The storefront home page renders exactly the enabled sections, in the saved order, and fails open to the default order if the fetch fails.
- [x] Every save is audit logged with the full before/after.

## Test cases
1. `GetHomeLayout` returns the full registry, default order, all enabled, before anything is ever saved.
2. `UpdateHomeLayout` with a full valid reordering saves and is reflected on the next `GetHomeLayout`; audit log records the full before/after.
3. `UpdateHomeLayout` with a missing registry key → rejected, nothing written.
4. `UpdateHomeLayout` with an unknown key → rejected, nothing written.
5. `UpdateHomeLayout` with a duplicated key → rejected, nothing written.
6. Non-Owner/Manager/Content-editor role calling the admin routes → 403.

## Out of scope
- Per-section *content* editing beyond the existing banners screen (e.g. editing the trust-strip's three claims, or the category grid's category list) — this spec only controls which whole sections show and in what order, not their internal content.
- Adding new section types beyond the PRD's fixed five, or a generic drag-and-drop page builder — the registry is intentionally closed, same "no on-the-fly keys" precedent as feature flags/credentials.
- Per-section A/B testing or scheduling (banners already have their own schedule window; sections here are a simple on/off + order).
