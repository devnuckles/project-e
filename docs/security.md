# Security

Audit and hardening log. Updated whenever a security review runs or a finding is fixed. See `.claude/skills/queens-export-backend-security` for the standing checklist this app is held to.

## 2026-12-23 audit

### Uploads (product images, banner media, store logo)

All three upload endpoints took `{ filename, mimeType, dataBase64 }` and trusted the client-supplied `mimeType` with no size cap beyond the body parser's default. Fixed:

- **Type allowlist, checked by file signature** (`apps/api/src/modules/shared/domain/media-validation.ts`): only JPG, PNG, GIF, ICO and AVIF are accepted, verified against the decoded bytes' magic numbers — not the client-supplied `mimeType`, which is trivially spoofable. SVG and every other type are rejected; excluding SVG specifically closes a stored-XSS vector (an SVG can carry `<script>`/event-handler payloads that execute if ever served inline or loaded as a document).
- **5MB cap** on decoded byte size, enforced in the same validator, independent of any transport-level limit.
- Wired into all three use cases (`AddProductImage`, `UploadBannerMedia`, `UploadStoreLogo`) before the file reaches `MediaStorage`.
- `AddProductImageDto.isVideo` exists in the domain but has no admin UI yet — nothing sends it `true` today, so every upload through that endpoint is validated as a still image for now. Revisit when a real video upload path is built.

### Request body size

Nest's default JSON body limit (100kb) was never raised, which would have rejected a legitimate 5MB image (≈6.7MB base64-encoded) before it ever reached the new validator above. `apps/api/src/main.ts` now sets an explicit 8MB limit on both the JSON and urlencoded body parsers — enough headroom for a 5MB upload plus JSON/base64 overhead, without opening the body up to arbitrary size.

### HTTP security headers

`apps/api/src/main.ts`: `helmet()` now sets HSTS (180 days, includes subdomains, preload) and `Referrer-Policy: no-referrer`. CSP is applied per-route rather than globally, because Swagger UI at `/docs` needs its own looser policy to render; every other route gets `default-src 'none'; frame-ancestors 'none'`.

`apps/admin/next.config.mjs` and `apps/web/next.config.mjs`: both now send `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` and the same HSTS header on every route. This intentionally stops short of a full `script-src`/`style-src` lockdown for the two Next.js apps — that needs a nonce or hash-based CSP wired through Next's script/style pipeline, which isn't in place yet, and shipping a broken storefront is worse than a partial header set. Tracked as a follow-up below.

### Dependency / CVE audit (`bun audit`)

21 advisories found across the workspace. `bun audit fix` applied the in-range upgrades it could (ajv, yaml) automatically. Everything left is one of:

- A devDependency only ever run by a developer locally — `eslint` and its transitive `ajv`/`js-yaml`/`minimatch`, `node-pg-migrate`'s `glob` (used only by the `migrate` script), `openapi-to-postmanv2` and its whole dependency tree (`@faker-js/faker`, `postman-collection`, `uuid`, `semver`, `js-yaml`, `lodash`, `yaml`) — used only by the `docs:generate` script, never at runtime.
- Build-time only — `postcss` as pulled in by Tailwind/Next's build pipeline; never runs against attacker-controlled input in the deployed server.
- `jsonwebtoken`'s transitive `semver` (ReDoS in range parsing) — not reachable with attacker-controlled input; `@nestjs/jwt` doesn't parse version ranges at request time.

**Not fixed, needs a deliberate follow-up**: `zod@3.25.76` (high — "Zod can exhaust memory while validating oversized constrained collections") is a direct runtime dependency in all three apps (`apps/api`, `apps/admin`, `apps/web`), used for every request-boundary and form validation schema. The fix is a major version bump (3.x → 4.6.6+) with breaking API changes across every schema file. That's a cross-cutting migration, not a drive-by patch — it needs its own session with full typecheck/test/build verification in all three apps and a manual browser pass on both frontends' forms, not something to land silently as part of this hardening pass.

### Reviewed and already solid (no change needed)

Spot-checked against the backend-security checklist and found already in place from earlier work:
- Cookies: `httpOnly` + `secure` + `SameSite=Lax` on the refresh token (`apps/identity/interface/cookies.ts`).
- CORS: explicit origin allowlist from `CORS_ALLOWED_ORIGINS`, not a wildcard.
- Mass assignment: global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })` strips/rejects any field not declared on a DTO.
- SQL: no string-concatenated queries found; repositories use parameterised `pg` queries throughout.
- Webhook signatures: courier webhook token compared with `crypto.timingSafeEqual`, never `===`.
- Idempotency: checkout carries an idempotency key end to end (`ordering` module).

## Needs your action
- Decide whether/when to do the zod 3→4 migration (see above) — it touches every validation schema in the repo.
- A full script-src/style-src CSP for `apps/web` and `apps/admin` needs a nonce-based setup through Next's `<Script>`/style pipeline; not done here.
