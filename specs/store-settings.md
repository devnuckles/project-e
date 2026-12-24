# Spec: Store settings (store & legal, payment/courier credentials, message templates, tracking)
PRD reference: docs/PRD.md "Settings" (R1) — Store and legal; Payments and couriers (credential entry only); Message templates; Tracking (Meta Pixel and Conversions API, Google Analytics). "Delivery zones and charges" (same PRD section) is a separate, already-in-flight piece of work and is explicitly out of scope here.
Status: draft

## Goal (one sentence)
Give the Owner (and, for the lower-sensitivity areas, the Manager) a single place in the admin panel to maintain the store's legal/contact facts, enter real payment-gateway/SMS/courier credentials safely, author the SMS/WhatsApp/email templates the storefront will eventually send, and record the analytics ids the storefront will eventually load.

## Why one module, four controllers
Built as one bounded context, `apps/api/src/modules/store-settings/`, with four controllers rather than four modules — mirrors `CourierModule`'s own precedent of splitting `CourierAdminController` (booking) from `CourierDistrictDefaultsController` (a Settings surface) inside one module when the sub-areas share a domain but differ in who may call them. The four areas here (store/legal, credentials, templates, tracking) share no code and don't depend on each other, so nothing is lost by keeping them in one module; splitting into separate modules would only add boilerplate (four `.module.ts` files, four token files) for no isolation benefit, since none of them is a reusable port another bounded context needs to import.

## Users and permissions
PRD's permissions table has one blanket row — "Settings, payments and staff: Owner Full, Manager/everyone else –" — but its own prose for the Settings section singles out only "Payments and couriers" as "(owner only)", and the existing `courier-district-defaults.controller.ts` precedent already establishes that a Settings sub-area with its own more specific PRD permission row (there: "Courier booking and labels", Full/Full) overrides the blanket Settings row rather than being blocked by it. Store/legal, message templates and tracking have no such specific row of their own, so this spec follows the PRD's own explicit distinction instead: only "Payments and couriers" credentials carry the "(owner only)" parenthetical; the other areas are treated like every other non-financial admin surface (Owner/Manager Full), consistent with how Manager has Full access almost everywhere else in the permissions table.

- **Store and legal** (`/admin/settings/store`): Owner, Manager — view and edit.
- **Payments and couriers credentials** (`/admin/settings/payment-credentials`): **Owner only** — matches the PRD's explicit parenthetical and the `specs/feature-flags.md` precedent for this exact PRD line.
- **Message templates** (`/admin/settings/message-templates`): Owner, Manager — view and edit.
- **Tracking** (`/admin/settings/tracking`): Owner, Manager — view and edit. Not credential-like (no secret an attacker could misuse), so it sits at the same level as store/legal, not Payments' Owner-only level.
- No role decodes a JWT client-side to decide what to show — every admin screen calls its gate endpoint and treats a 403 as "no access" (same precedent as `feature-flags/page.tsx` and `settings/couriers/page.tsx`).

## Behaviour (numbered, testable)

### 1. Store and legal
1. A single settings row always exists conceptually — `GET /admin/settings/store` returns it even before an Owner/Manager has ever saved anything (defaults: empty strings/nulls), same "always-readable, sparse until touched" shape as feature flags.
2. `PATCH /admin/settings/store` updates only the fields present in the body (partial update) — store name, trade licence number, business id, contact phone/email/address, and three policy texts (terms, privacy, return/exchange) each in Bangla and English. No separate policy-authoring feature exists yet in `apps/web` (no `about`/`terms`/`privacy` routes as of this build), so this spec stores the texts directly rather than deferring them.
3. `POST /admin/settings/store/logo` uploads a new logo (base64 JSON body, same shape as Catalog's `AddProductImageDto` — no multipart/multer needed for a stand-in storage adapter) and stores the returned URL on the settings row. Reuses the existing `MediaStorage` port and its `LoggingMediaStorage` stand-in verbatim (logged and dropped, same honest caveat as product images) — no attempt to fix or replace it here.
4. Every write (`PATCH` or logo upload) is audit logged with the before/after of the changed fields (logo: the old/new URL, never file bytes).

### 2. Payments and couriers — credential entry
5. A fixed, code-defined **registry** (`CREDENTIAL_REGISTRY`, mirrors `FEATURE_FLAG_REGISTRY`) lists every credential field that exists: `sslcommerz_store_id`, `sslcommerz_store_password`, `sms_provider_api_key`, `sms_provider_sender_id`, `pathao_client_id`, `pathao_client_secret`, `pathao_username`, `pathao_password`, `steadfast_api_key`, `steadfast_api_secret`, `meta_conversions_api_token`. Each entry has a label, description and a `provider` grouping (`sslcommerz` | `sms` | `pathao` | `steadfast` | `meta`) for the admin UI to group fields under.
6. `GET /admin/settings/payment-credentials` returns one row per registry key: `{ key, label, description, provider, isSet, maskedValue, updatedAt, updatedBy }`. **`maskedValue` is never the real value** — `null` if unset, else `"•••• " + last 4 characters` of the decrypted value (or just `"••••"` if the stored value is shorter than 4 characters). The real plaintext never leaves the server after the moment it is written.
7. `PUT /admin/settings/payment-credentials/:key { value: string }` encrypts `value` (AES-256-GCM, see "Security notes") and upserts it. An empty/blank `value` is rejected (400) — the UI contract is "leave the field blank to keep the existing secret", so blank must never mean "clear it"; clearing is a separate, explicit action.
8. `DELETE /admin/settings/payment-credentials/:key` explicitly clears a credential (sets it back to unset). Separate from `PUT` so "I want to remove this credential" is always a deliberate, named action, never an accidental side effect of an empty form field.
9. `:key` not in the registry → 404 on any of the three routes above, same precedent as feature flags (never silently creates a new key).
10. Every set/clear is audit logged as `store_settings.credential_set` / `store_settings.credential_cleared` with `before`/`after` recording only `{ wasSet, isSet }` booleans — **the credential value itself, encrypted or not, is never written to the audit log.**
11. Nothing in this pass wires these values into `UnverifiedPaymentGateway`, `LoggingSmsGateway`, `LoggingPathaoGateway` or `LoggingSteadfastGateway` — those adapters keep behaving exactly as before. Consuming these stored credentials is explicitly deferred follow-up work for once real vendor accounts exist.

### 3. Message templates
12. A fixed, code-defined **registry** (`MESSAGE_TEMPLATE_REGISTRY`) lists every template key this build can anticipate from the codebase's actual notification touchpoints: `otp_code` (the only touchpoint with a real caller today — `LoggingSmsGateway.sendOtp`, sms-only) plus `order_confirmation`, `order_dispatched`, `order_delivered`, `order_cancelled` (the PRD's "SMS or WhatsApp order confirmation" plus the rest of the order-status lifecycle, `ordering.types.ts`'s `ORDER_STATUSES` — not wired to any sender yet, same "build the storage ahead of the real consumer" precedent as `specs/feature-flags.md`). Each registry entry lists its allowed channels (`sms` | `whatsapp` | `email`) and its available `{{variables}}`.
13. `GET /admin/settings/message-templates` returns one row per registry-key × allowed-channel × language (`bn`, `en`) combination: `{ key, label, channel, language, variables, body, active, updatedAt, updatedBy }` — `body` is `""` and `active` is `false` until an Owner/Manager saves that combination (sparse-override shape, same as feature flags).
14. `PUT /admin/settings/message-templates/:key/:channel/:language { body: string, active: boolean }` upserts that combination. `:channel` must be one of the registry entry's allowed channels for `:key`; `:language` must be `bn` or `en`; an unknown `:key` or a disallowed channel for that key → 404. `body` may be an empty string (an Owner can save an inactive placeholder) — unlike a credential, an empty template body is a normal, meaningful state, not an accidental clear.
15. No variable-syntax validation beyond storing the free-text body — the UI shows the registry's variable list next to the editor so the Owner/Manager knows what's available; this pass does not parse or enforce `{{variable}}` usage in the body.
16. Every save is audit logged with before/after of `{ body, active }`.
17. Nothing in this pass reads these templates from the actual SMS-sending code path — that remains `LoggingSmsGateway`/future WhatsApp/email senders' own follow-up work.

### 4. Tracking
18. A single settings row always exists conceptually, same "always-readable, sparse until touched" shape as store/legal (#1): `GET /admin/settings/tracking` returns `metaPixelId: null, ga4MeasurementId: null, trackingEnabled: false` before anything is ever saved.
19. `PATCH /admin/settings/tracking` partially updates `metaPixelId`, `ga4MeasurementId`, `trackingEnabled` — plain ids, not secrets, so no encryption (unlike payment credentials). Every save is audit logged with before/after of the changed fields.
20. The Meta Conversions API server-side access token *is* a secret, so it is stored as a `meta_conversions_api_token` entry in the encrypted credential registry (`CREDENTIAL_REGISTRY`, see "Payments and couriers — credential entry" above and Security notes), not in this plain-fields table — same Owner-only `GET/PUT/DELETE /admin/settings/payment-credentials/:key` surface as every other credential, masked the same way. **Still not built in this pass**: actually loading the Pixel/GA4 scripts (or sending Conversions API events) from `apps/web`, and gating that on visitor consent — `apps/web` has no cookie-consent UI yet for that gate to check, so wiring the scripts/events in now would mean firing tracking with no real consent mechanism behind it, which the PRD's own business rules forbid ("Tracking respects each visitor's consent choice").

## Data and API (tables, endpoints, events)

**`store_settings`** — singleton row (`singleton boolean primary key default true check (singleton)` guarantees exactly zero or one row): `store_name`, `logo_url`, `trade_licence_number`, `business_id`, `contact_phone`, `contact_email`, `contact_address`, `policy_terms_bn`, `policy_terms_en`, `policy_privacy_bn`, `policy_privacy_en`, `policy_return_exchange_bn`, `policy_return_exchange_en` (all nullable text except `store_name`, default `''`), `updated_at`, `updated_by`.

**`payment_credentials`**: `key` (text, primary key — free text, validated against the code registry in the application layer, same precedent as `feature_flags.key`), `value_encrypted` (text, nullable — AES-256-GCM payload), `updated_at`, `updated_by`.

**`message_templates`**: `key`, `channel` (`CHECK ... IN ('sms','whatsapp','email')`), `language` (`CHECK ... IN ('bn','en')`), primary key `(key, channel, language)`, `body` (text, not null default `''`), `active` (boolean, not null default `false`), `updated_at`, `updated_by`.

**`tracking_settings`** — singleton row (same guard idiom as `store_settings`): `meta_pixel_id`, `ga4_measurement_id` (both nullable text), `tracking_enabled` (boolean, not null default `false`), `updated_at`, `updated_by`.

All four mutated in place by design (no `REVOKE UPDATE/DELETE`) — same as `feature_flags`/`courier_district_defaults`, unlike the append-only `audit_log`/`stock_ledger`.

| Method & path | Purpose | Auth |
| --- | --- | --- |
| `GET /admin/settings/store` | Read store/legal facts | Owner, Manager |
| `PATCH /admin/settings/store` | Partial update of store/legal facts | Owner, Manager |
| `POST /admin/settings/store/logo` | Upload/replace the logo | Owner, Manager |
| `GET /admin/settings/payment-credentials` | List every registry credential, masked | Owner only |
| `PUT /admin/settings/payment-credentials/:key` | Set a credential's value | Owner only |
| `DELETE /admin/settings/payment-credentials/:key` | Clear a credential | Owner only |
| `GET /admin/settings/message-templates` | List every registry key × channel × language combination | Owner, Manager |
| `PUT /admin/settings/message-templates/:key/:channel/:language` | Save a template's body/active state | Owner, Manager |
| `GET /admin/settings/tracking` | Read tracking ids/toggle | Owner, Manager |
| `PATCH /admin/settings/tracking` | Partial update of tracking ids/toggle | Owner, Manager |

**Events:** none new beyond the existing generic audit-log entries (`store_settings.updated`, `store_settings.logo_updated`, `store_settings.credential_set`, `store_settings.credential_cleared`, `store_settings.message_template_set`).

## Edge cases and failure paths
- `GET /admin/settings/store` before anything is ever saved → returns the all-defaults row, not 404 (same "always exists conceptually" precedent as feature flags returning registry defaults).
- `PUT /admin/settings/payment-credentials/:key` with an empty string or whitespace-only value → 400 `VALIDATION`, nothing written, no audit entry — never silently treated as "clear".
- `PUT`/`DELETE` on a `:key` not in `CREDENTIAL_REGISTRY` → 404, no row touched, no audit entry.
- `PUT /admin/settings/message-templates/:key/:channel/:language` where `:channel` isn't in that key's allowed channels (e.g. `otp_code`/`whatsapp`) → 404, same "not a place to invent config" precedent as feature flags.
- Two Owners edit the same credential/template at nearly the same moment → last write wins (simple upsert); no optimistic-concurrency guard, same precedent as feature flags — these are low-frequency admin edits, not money/stock paths.
- Logo upload with an unsupported/oversized file → rejected the same way `AddProductImageDto` already handles it today (no new validation invented here beyond what Catalog's image upload already does).
- Database briefly unreachable → propagates like any other repository call; no special handling invented here.

## Security notes (authorization, input, abuse)
- Every route: `JwtAuthGuard` + `RolesGuard` + an explicit `@Roles()` allowlist (`RolesGuard` lets any authenticated role through a route with none at all — never omitted here).
- **Encryption at rest:** every registry credential — including `meta_conversions_api_token` — shares one `payment_credentials` table and encryption path; `value_encrypted` uses AES-256-GCM via Node's built-in `crypto`, the same algorithm and format `OtplibTotpService` already uses for `totp_secret_encrypted` (`iv.authTag.ciphertext`, each base64, period-joined). The key comes from a new env var, `SETTINGS_CREDENTIAL_ENCRYPTION_KEY` (32 random bytes as hex, validated the same way `TOTP_SECRET_ENCRYPTION_KEY` is in `env.validation.ts`) — **a separate key from `TOTP_SECRET_ENCRYPTION_KEY` and `OTP_CODE_HASH_SECRET`**, never reused across cryptographic purposes (existing project precedent, see `OTP_CODE_HASH_SECRET`'s own comment).
- **Masking:** `GET /admin/settings/payment-credentials` never returns `value_encrypted` or its decrypted form — only `isSet` and a `maskedValue` derived from decrypting server-side and keeping only the last 4 characters. No endpoint anywhere round-trips a real secret back to a browser after it is first saved.
- **Audit log never contains a secret value** — only booleans (`wasSet`/`isSet`) for credential changes, and the full before/after for store/legal and message-template changes (those are not secrets).
- No secrets in logs: nothing in this module logs a credential's value, masked or not, beyond what the audit log already stores.
- Input validation: `class-validator` DTOs at every controller boundary (`whitelist: true` / `forbidNonWhitelisted: true` is already global in `main.ts`). `:key`/`:channel`/`:language` route params are checked against the in-memory registries before touching the database — never used to build a dynamic query.

## Acceptance criteria (checklist)
- [ ] Owner and Manager can read and edit store/legal facts; a third role gets 403.
- [ ] Logo upload stores a URL from the existing `MediaStorage` stand-in and updates the settings row.
- [ ] Only Owner can read or write payment/courier credentials; Manager gets 403.
- [ ] A saved credential's real value never appears in any `GET` response, ever — only `isSet`/`maskedValue`.
- [ ] Setting a credential with a blank value is rejected; clearing requires the explicit `DELETE`.
- [ ] Setting/clearing an unregistered credential key 404s.
- [ ] Owner and Manager can read and edit message templates; a third role gets 403.
- [ ] Saving a template for a channel not allowed for that key 404s.
- [ ] Every write across all four areas is audit logged; a credential's audit entry never contains its value.
- [ ] `GET /admin/settings/tracking` with nothing ever saved → defaults (both ids null, `trackingEnabled: false`), 200.
- [ ] Non-Owner/Manager role calling any tracking route → 403.

## Test cases
1. `GET /admin/settings/store` with nothing ever saved → defaults, 200.
2. `PATCH /admin/settings/store` updates only the given fields, leaves others untouched; audit log records before/after.
3. Logo upload stores the stand-in's returned URL on the settings row.
4. Non-Owner/Manager role calling any store/legal route → 403.
5. `GET /admin/settings/payment-credentials` for a never-set key → `isSet: false`, `maskedValue: null`.
6. `PUT .../payment-credentials/:key` with a real value → subsequent `GET` shows `isSet: true` and a masked value, never the real one.
7. `PUT .../payment-credentials/:key` with `""` → 400, nothing stored.
8. `PUT`/`DELETE` on an unregistered key → 404.
9. `DELETE .../payment-credentials/:key` on a set credential → `isSet` becomes `false` again.
10. Manager calling any payment-credentials route → 403.
11. Credential audit log entries never contain the plaintext or ciphertext value.
12. `GET /admin/settings/message-templates` lists every registry key × allowed-channel × language combination, defaults `body: "", active: false` until saved.
13. `PUT .../message-templates/otp_code/whatsapp/bn` (an unsupported channel for that key) → 404.
14. `PUT .../message-templates/:key/:channel/:language` saves body/active; reflected on next `GET`; audit logged.
15. Non-Owner/Manager role calling any message-template route → 403.
16. AES-256-GCM round-trip: encrypting then decrypting a value returns the original plaintext; a tampered ciphertext/auth tag fails to decrypt.
17. `GET /admin/settings/tracking` with nothing ever saved → defaults, 200.
18. `PATCH /admin/settings/tracking` updates only the given fields, leaves others untouched; audit log records before/after.

## Out of scope
- Delivery zones and charges (separate, already-in-flight work — explicitly excluded per this task's brief).
- Wiring stored credentials into `UnverifiedPaymentGateway`, `LoggingSmsGateway`, `LoggingPathaoGateway`, `LoggingSteadfastGateway` — follow-up work once real vendor accounts exist.
- Wiring message templates into any actual SMS/WhatsApp/email send path — same follow-up as above.
- Authoring/serving public policy pages in `apps/web` (terms/privacy/return pages as customer-facing content) — this spec only stores the legal *text* an Owner/Manager can edit; if/when a separate pages/CMS feature ships, it can read these same columns instead of duplicating authoring.
- Actually injecting Pixel/GA4 scripts (or sending Conversions API events) into/from `apps/web`, and consent-gating that — see #20.
- Multiple logo variants (favicon, social-share image) — one logo URL only, matching the PRD's single "logo" bullet.
- Credential rotation history, expiry reminders, or per-provider test/"verify connection" buttons.
