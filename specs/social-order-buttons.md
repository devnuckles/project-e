# Spec: Storefront WhatsApp/Messenger order buttons
PRD reference: docs/PRD.md "Customer web app: requirements → Product page" (untagged, R1): "Order buttons: Add to cart, plus Order on WhatsApp and Order on Messenger with the product and size pre-filled."
Status: built

## Goal (one sentence)
Let a customer who has already picked a colour/size jump straight into a WhatsApp or Messenger chat with the shop, the product and size already carried along, without requiring the AI sales agent (a separate, deferred build) to exist first.

## Users and permissions
- **Storefront customer** (`apps/web`'s product page): sees the buttons, no auth. Neither button ever appears until an Owner/Manager has configured the matching contact handle — a configured-but-broken link is worse than no link.
- **Owner, Manager** (`/admin/settings/store`, same gate as the rest of "Store and legal", `specs/store-settings.md` #1): set/clear the WhatsApp Business number and Facebook Page username that feed both links.
- No new staff-facing surface beyond those two new fields on an existing screen.

## Behaviour (numbered, testable)
1. `store_settings` gains two existing-pattern nullable fields, `whatsappNumber` and `facebookPageUsername`, read/written through the existing `GET/PATCH /admin/settings/store` endpoints — no new admin endpoint, same partial-update semantics as every other store/legal field (`specs/store-settings.md` #2).
2. A new, unauthenticated `GET /store-settings/public` returns `{ storeName, whatsappNumber, facebookPageUsername }` only — a deliberate projection of the full store-settings row, never the contact email/address or policy texts, so the one public read this bounded context has can't leak anything sensitive alongside it.
3. **WhatsApp:** once a customer has picked a colour and an in-stock size, "Order on WhatsApp" renders as `https://wa.me/<digits-only-number>?text=<url-encoded "Hi! I'd like to order: {title} ({colour}, size {size}) — {absolute product URL}">`. Opens in a new tab; the customer still taps Send themselves inside WhatsApp — "pre-filled" means the compose box, not an auto-sent message. Hidden entirely when `whatsappNumber` is null.
4. **Messenger:** same gating, renders as `https://m.me/<page-username>?ref=order_<slug>_<size>`. Unlike WhatsApp, Meta's `m.me` links have no equivalent of a `text` param — `ref` only reaches the Page as a referral payload on a webhook event, invisible to the customer unless a bot reads and replies to it. No such bot exists yet (the AI sales agent is its own deferred feature), so today this link only opens the chat thread; the product/size are encoded in `ref`, ready for that future bot, not shown to the customer as pre-filled text. Hidden entirely when `facebookPageUsername` is null.
5. Neither button appears before a size is selected — same "needs a specific variant" gating `VariantSelector` already applies to price/discount display and Add to cart.
6. The product URL used in the WhatsApp message is built from `NEXT_PUBLIC_SITE_URL` (same env var and fallback `apps/web`'s `sitemap.ts`/`robots.ts`/`layout.tsx` already use), not a relative path — the message must resolve correctly for a reader with the product page closed.
7. A failure to reach `GET /store-settings/public` (network error, API down) never breaks the product page — both buttons are simply absent, same best-effort reasoning as `NotifyOrderEvent`'s SMS sends.

## Data and API (tables, endpoints, events)
`store_settings` gains two columns: `whatsapp_number` (text, nullable), `facebook_page_username` (text, nullable) — same singleton row, same `PATCH /admin/settings/store` write path, no new table.

| Method & path | Purpose | Auth |
| --- | --- | --- |
| `GET /store-settings/public` | Read `{ storeName, whatsappNumber, facebookPageUsername }` | None |

No new audit-log action — these two fields ride the existing `store_settings.updated` entry alongside every other store/legal field.

## Edge cases and failure paths
- Neither field ever configured → `GET /store-settings/public` returns both as `null`; the product page renders with no social buttons, same visual slot as today (no empty gap, no broken link).
- `whatsappNumber` saved with spaces/dashes/a leading `+` (e.g. `+880 1711-223344`) → `buildWhatsappOrderLink` strips every non-digit character before building the `wa.me` URL; no validation rejects an oddly-formatted number at save time (an Owner typing their own business number correctly is trusted, same level of input strictness as `contactPhone`).
- `facebookPageUsername` saved with a leading `@` or a full `facebook.com/...` URL by mistake → not corrected or validated server-side; the resulting `m.me` link would be wrong. Documented here as a real but low-frequency risk (one Owner-entered field, visibly wrong on first click, trivially fixed by re-saving) rather than built around with parsing logic.
- A customer on an in-app browser (Facebook/Messenger's own webview) without WhatsApp/Messenger installed → the OS/browser's own "open in app" handling applies; this spec does not special-case in-app browsers beyond what `target="_blank"` already does.

## Security notes (authorization, input, abuse)
- `GET /store-settings/public` exposes exactly three fields, none of them secret, PII, or operationally sensitive (no contact email/address, no policy text, no credential) — reviewed specifically so adding this public route doesn't widen `store_settings`' exposure beyond what the storefront already needs.
- No new write surface — both fields are written through the existing Owner/Manager-gated `PATCH /admin/settings/store`, already covered by that route's `JwtAuthGuard`/`RolesGuard`/audit logging.
- `ref` passed to `m.me` is sanitized to a restricted character set (`[a-zA-Z0-9_\-.:]`, 200-character cap) before being placed in the URL — defensive even though it's built from already-trusted catalog data (product slug, size), not user input.

## Acceptance criteria (checklist)
- [x] Owner/Manager can set and clear `whatsappNumber`/`facebookPageUsername` from `/admin/settings/store`; a third role gets 403 (same gate as the rest of that screen).
- [x] `GET /store-settings/public` requires no auth and returns only `storeName`/`whatsappNumber`/`facebookPageUsername` — never contact email/address or policy text.
- [x] On the product page, "Order on WhatsApp" only appears once both a WhatsApp number is configured and a specific colour/size is selected; its `href` is a well-formed `wa.me` link with the product, colour, size and product URL in the pre-filled text.
- [x] "Order on Messenger" only appears once both a Page username is configured and a specific colour/size is selected; its `href` is a well-formed `m.me` link.
- [x] Neither button renders when its matching setting is unset.
- [x] A `GET /store-settings/public` failure never blocks or breaks the rest of the product page.

## Test cases
1. `GetPublicStoreSettings` returns `{ storeName: "", whatsappNumber: null, facebookPageUsername: null }` before anything is ever saved.
2. `GetPublicStoreSettings` after a save returns the three public fields and never leaks `contactEmail`/`contactAddress`/`policyTermsEn` in its JSON-serialized output.
3. `buildWhatsappOrderLink` returns `null` when the number is `null`/empty; strips non-digit characters and URL-encodes the pre-filled text otherwise.
4. `buildMessengerOrderLink` returns `null` when the username is `null`/empty; sanitizes the `ref` payload to the restricted character set otherwise.
5. `GET /admin/settings/store` and `PATCH /admin/settings/store` round-trip `whatsappNumber`/`facebookPageUsername` like any other store/legal field (covered by the existing generic partial-update test for that endpoint).

## Out of scope
- The AI sales agent actually reading Messenger's `ref` referral payload and replying with the right product/size — that's the AI agent's own, separately-scoped, deferred build.
- Validating or normalizing `facebookPageUsername`/`whatsappNumber` formats at save time beyond what `contactPhone` already gets (free-text, Owner-trusted).
- "Order on WhatsApp"/"Order on Messenger" anywhere outside the product detail page (e.g. the cart or a product-list card) — the PRD's own wording scopes this to the product page only.
- A WhatsApp Business webhook/bot replying automatically to the pre-filled message — that's order-taking automation, part of the AI sales agent, not this.
