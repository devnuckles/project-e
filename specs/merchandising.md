# Spec: Merchandising (product badges, home page, banners and home sections)
PRD reference: "Customer web app: requirements → Storefront and discovery" (home page bullet), "Product page" (compare-at price bullet); "Admin panel: requirements → Promotions and content" ("Banners and home sections with schedule (R1)"); "Permissions by role" (Content editor row); AGENTS.md non-negotiable rules (no fake reviews or stats); specs/catalog.md (product/variant fields this extends).
Status: draft

## Goal (one sentence)
Give the storefront a real home page (current drop, six categories, trust strip, new arrivals, best sellers) and admin-curated badges and banners — every claim on the page traceable to an admin-entered, real fact (a real compare-at price, a real curation flag, a real schedule), never a fabricated stat.

## Users and permissions
- **Owner, Manager, Content editor:** Full on `featured`/compare-at price (already part of `specs/catalog.md` #2) and on banners — same "Content editor | Marketing helper | Banners, drop pages, blog, SEO fields" row the PRD gives this module.
- **Order desk, Packer, Support:** No access (banners are marketing content, not order/fulfilment data).
- **Customer / AI sales agent:** read-only, only `active` banners within their schedule window, and badge state is a read-only derived view — nobody outside Content roles can set a badge directly except via the real fields it's computed from.

## Behaviour (numbered, testable)
1. **`featured` flag (bestseller badge):** a plain boolean on `products`, set only by an Owner/Manager/Content editor who has looked at real sales — not computed, not a ranking algorithm. Shown as a "Bestseller" badge on any published product where `featured = true`. No count, percentile or "X sold" figure is ever shown next to it (AGENTS.md: no fake stats).
2. **Compare-at / "Sale" badge:** reuses `product_variants.compare_at_price_poisha` (already in `specs/catalog.md` #2 and already implemented end-to-end in Catalog). A variant shows a "Sale -X%" badge when `compare_at_price_poisha` is set and strictly greater than `price_poisha`; the percentage is computed at read time (`round((compare_at - price) / compare_at * 100)`), never stored, never invented. A product card showing multiple variants uses the variant with the single largest discount for its one badge (ties broken by lowest price); the product detail page shows the figure per-variant as the customer picks a size/colour.
3. **"New" badge:** computed, never stored. A product is "new" while `now() - published_at <= NEW_ARRIVAL_WINDOW_DAYS` (default 14, read from config, not hardcoded in the UI). `published_at` is a new product field set once, the first time a product is published (not reset by unpublish/edit/republish — re-publishing an existing listing after a copy edit doesn't make it a new arrival again). A product that has never been published has no "New" badge (it isn't visible to customers anyway).
4. **Badge precedence and placement:** at most the badges that are true are shown together (a product can be genuinely New *and* on Sale *and* a Bestseller at once — all three render, small, stacked top-left) — but never a badge the data doesn't support. Badges sit in a corner overlay that never covers the garment's centre third of the photo (CSS-positioned, not baked into the image).
5. **Home page sections**, each Server-Component rendered, no client-side carousel/slider library (PRD performance budget: initial JS on home kept under ~200KB):
   - **Current drop / hero:** the most recent genuinely-current content — in R1 (before scheduled Drops exist, PRD "Drops and collections" is R2) this is the newest *active* banner marked as the hero slot (#7), or, if no banner is scheduled, a plain on-brand hero built from real catalog data (newest published product) — never a placeholder lifestyle image with invented copy.
   - **Six categories:** the fixed R1 categories (`specs/catalog.md` #8, already seeded) as a visual grid, each tile linking to `/products?category=<slug>`.
   - **Trust strip:** exactly three short, text-only badges — QC passed, Cash on delivery, Size exchange — matching PRD's named three, no additional invented claims, no icons that imply a stat ("10,000+ happy customers" etc. is explicitly out).
   - **New arrivals rail:** published products within the New window (#3), newest first, capped at a page size (e.g. 12), native horizontal scroll (`overflow-x-auto` + `snap-x`), no JS carousel.
   - **Best sellers rail:** published products with `featured = true`, same rendering approach. If fewer than a handful are curated, the rail shows what exists — it is never padded with non-featured products to look fuller (that would misrepresent the flag).
6. **Banners/home sections (new `banners` table, Content bounded context):** each banner has an image/media reference (reusing Catalog's existing media-upload mechanism — see #8), headline, link target (an internal path, e.g. `/products?category=jeans`, or an absolute URL), `starts_at`, `ends_at` (nullable — a null `ends_at` runs indefinitely), `active` (an admin on/off switch independent of the schedule), and `sort_order` (integer, lower first).
7. A banner is **live** on the home page only when `active = true` AND (`starts_at` is null OR `starts_at <= now()`) AND (`ends_at` is null OR `now() <= ends_at`) — evaluated at read time on every request, never cached stale. Live banners render in `sort_order` ascending; ties broken by `created_at`.
8. **Media for banners:** there is no separate banner-upload pipeline. Banners store a `media_url` + `alt_text`, uploaded through the same `MediaStorage` port Catalog's product images use (`CATALOG_TOKENS.MediaStorage`, bound today to `LoggingMediaStorage` — the same known stand-in: uploads are accepted and logged but not durably stored). This is a documented limitation inherited from Catalog, not a new one — fixing real object storage is out of scope here exactly as it is in `specs/catalog.md`.
9. **Admin banner management:** list (all banners, any schedule state, ordered by `sort_order`), create, update (including re-scheduling), delete, and reorder (drag-and-drop updates `sort_order` for the affected rows in one request, same shape as Catalog's `PATCH /admin/catalog/products/:id/images/order`). Deleting a banner is a hard delete (banners are ephemeral marketing content, not a financial/audit-grade ledger — unlike stock or audit logs).
10. Every admin banner write is role-checked (Owner/Manager/Content editor) and audit logged with before/after values, same as Catalog (AGENTS.md).

## Data and API (tables, endpoints, events)
**Catalog additions** (same tables as `specs/catalog.md`, this spec only adds columns):
- `products.featured boolean not null default false`
- `products.published_at timestamptz` (nullable; set once on first publish by `PublishProduct`, never cleared by unpublish, never overwritten by a later re-publish)

**`banners`** (new table, owned by this spec's Content/Merchandising module): `id`, `media_url` (text), `alt_text` (text, nullable), `headline` (text), `link_target` (text), `starts_at` (timestamptz, nullable), `ends_at` (timestamptz, nullable), `active` (boolean, default true), `sort_order` (integer, default 0), `created_at`, `updated_at`.

**Admin API (Catalog, extended):**
| Method & path | Purpose | Access |
| --- | --- | --- |
| `PATCH /admin/catalog/products/:id` | now also accepts `featured` | Full: Owner/Manager/Content editor (unchanged route, new field) |

**Admin API (new `content` module):**
| Method & path | Purpose | Access |
| --- | --- | --- |
| `GET /admin/content/banners` | List every banner, any schedule state | Owner/Manager/Content editor |
| `POST /admin/content/banners` | Create a banner | Owner/Manager/Content editor |
| `PATCH /admin/content/banners/:id` | Update a banner (including schedule/active) | Owner/Manager/Content editor |
| `PATCH /admin/content/banners/order` | Reorder (`{ orderedBannerIds: string[] }`) | Owner/Manager/Content editor |
| `DELETE /admin/content/banners/:id` | Delete a banner | Owner/Manager/Content editor |

**Public/storefront API (new):**
| Method & path | Purpose | Auth |
| --- | --- | --- |
| `GET /content/banners/active` | Currently-live banners, `sort_order` ascending (#7) | Public |

**Storefront reads reused from Catalog** (no new endpoints): "New arrivals" = `GET /catalog/products?sort=newest` filtered client-of-the-API-side (in the home page's server component) to `published_at` within the window; "Best sellers" = a `featured=true` filter added to `ListProductsForStorefront`'s existing filter shape (mirrors how `colour`/`fit` already filter).

**Events:** `banner.created`, `banner.updated`, `banner.deleted` (audit-logged; no other module currently subscribes).

Cross-reference: variant pricing/compare-at and publish/status semantics → `specs/catalog.md`. Media upload stand-in → `specs/catalog.md` #6 and its Catalog `MediaStorage` port, reused as-is (#8).

## Edge cases and failure paths
- A product is `featured = true` but gets unpublished → the badge and the product both disappear from the storefront together (badges only ever render on published products, same guard as every other Catalog read).
- Two variants of the same product both show a genuine discount → the product card shows the larger one; the detail page's own variant selector shows each variant's real figure once selected, so nothing is ever overstated or understated.
- A banner's `starts_at` is in the future and `ends_at` is in the past (an admin mis-edits a schedule) → simply never live (both conditions must hold); no special error, just doesn't show, matching #7's plain AND logic.
- A banner's image upload hits the `LoggingMediaStorage` stand-in → the banner saves with a placeholder (`about:blank#not-configured-...`) URL exactly like a product image does today; the admin UI shows the same "photo coming soon" treatment `ProductImage` already renders rather than a broken image icon.
- Fewer than one "New arrivals" or "Best sellers" item exists → the rail section is omitted entirely from the home page (no empty rail, no placeholder tiles), not a broken-looking empty row.
- All banners are inactive or outside their schedule → the home page's hero falls back to the plain catalog-driven hero (#5), never a blank hero section.
- Reordering banners is attempted with an ID that doesn't exist (race with a concurrent delete) → that ID is silently skipped, the rest of the reorder applies (same tolerance as a concurrent-edit "last write wins" accepted elsewhere in this codebase, e.g. `specs/catalog.md` Edge cases).

## Security notes (authorization, input, abuse)
- Every admin banner write checks role (Owner/Manager/Content editor) and is audit logged with before/after values (AGENTS.md).
- The public `GET /content/banners/active` endpoint never returns a banner outside its live window under any circumstance — the `active`/`starts_at`/`ends_at` check happens server-side on every request (#7), not left to the client to filter.
- `link_target` accepts only an internal relative path or a well-formed absolute URL; it is rendered as an `href`, never interpolated into a script or evaluated — standard output-encoding, no new injection surface.
- `featured` can only be set through the existing role-gated `PATCH /admin/catalog/products/:id`, the same authorization path already covering every other product field — no second, looser write path is added for it.
- Badge computation (New/Sale) never trusts a client-supplied value — `published_at`, `compare_at_price_poisha` and `price_poisha` are all read server-side from the product/variant row, same as every other storefront read in `specs/catalog.md`.

## Acceptance criteria (checklist)
- [ ] A "Bestseller" badge appears only on published products with `featured = true`, set by an Owner/Manager/Content editor.
- [ ] A "Sale -X%" badge appears only when a variant's `compare_at_price_poisha` is set and genuinely greater than its price; the percentage is computed at read time.
- [ ] A "New" badge appears only within `NEW_ARRIVAL_WINDOW_DAYS` of a product's first publish, never its creation date, and never resets on a later edit/republish.
- [ ] Badges never cover a product photo's centre third.
- [ ] The home page renders six category tiles, a trust strip of exactly three text-only claims, a New arrivals rail and a Best sellers rail, each omitted when empty.
- [ ] Home page initial JS stays within the PRD's ~200KB budget — no carousel/slider client library added.
- [ ] A banner is live on the home page if and only if `active = true` and the current time is within `[starts_at, ends_at]` (open on either/both ends when null).
- [ ] Reordering, creating, updating and deleting banners are all role-gated to Owner/Manager/Content editor and audit logged.
- [ ] No page ships a numeric or percentage claim ("X happy customers", "Y sold") that isn't one of: a real price difference, a real schedule, or an explicit admin-entered flag.

## Test cases
1. Set `featured = true` on a published product → storefront listing and detail both show "Bestseller"; unpublish it → both the product and the badge disappear.
2. A variant with `price_poisha = 90000`, `compare_at_price_poisha = 120000` → badge reads "Sale -25%"; a variant with no `compare_at_price_poisha` → no Sale badge.
3. A variant with `compare_at_price_poisha` set lower than or equal to `price_poisha` (a data-entry mistake) → no Sale badge, never a negative/zero-percent badge.
4. Publish a product today, then edit and re-publish it in 20 days with `NEW_ARRIVAL_WINDOW_DAYS = 14` → no "New" badge (it reflects the first publish, not the latest).
5. Create a banner with `starts_at` tomorrow → absent from `GET /content/banners/active` today; present tomorrow once its window opens, without a deploy or cache clear.
6. Create a banner with `active = false` but a currently-open schedule window → absent from the live list.
7. Reorder three banners → `GET /content/banners/active` reflects the new `sort_order` immediately.
8. Content editor creates/edits/deletes a banner → succeeds; Order desk attempts the same → 403.
9. Zero products are currently `featured` → the home page renders without a "Best sellers" section, no error, no empty rail.

## Out of scope
- Drop pages with a launch time, countdown and quantity cap (PRD "Drops and collections (R2)") — the "current drop" hero in R1 is the newest live banner or a catalog-driven fallback, not a dedicated drop-page feature.
- Review-based "fit feedback" or any rating/review badge (R2; AGENTS.md "no fake reviews or stats" — none is added here regardless of release).
- Real object/media storage for banner images (tracked against Catalog's existing `LoggingMediaStorage` stand-in, not duplicated here).
- Coupons, abandoned-cart reminders, blog/pages/redirects (PRD, all R2, a different Promotions/content sub-area).
- A generic CMS/page-builder — banners are a fixed, small shape (image, headline, link, schedule), not an arbitrary content block system.
