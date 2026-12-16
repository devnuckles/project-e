# Spec: Product catalog (products, variants, categories, media)
PRD reference: "Admin panel: requirements → Catalog"; "Customer web app: requirements → Storefront and discovery", "Product page"; "Permissions by role" ("Catalog and prices"); AGENTS.md non-negotiable rules.
Status: draft

## Goal (one sentence)
Let Owner/Manager/Content editor build and publish bilingual, QC-backed product listings with per-size-and-colour variants, and let the storefront (and the AI agent) read that catalog without ever inventing a price, size, or claim the admin didn't enter.

## Users and permissions
- **Owner, Manager, Content editor:** Full on products, variants, media, categories, SEO fields, and the measured size chart (PRD permissions table: "Catalog and prices" = Full for all three).
- **Order desk, Packer, Support:** View only — they see catalog data (e.g. on an order line) but cannot change it.
- **Owner, Manager only:** Full on the blocked-brand-terms list (`#5`). This is a compliance guard, not ordinary content, so it gets the same higher bar as stock adjustments — **(proposed, confirm before building)**.
- **Customer / AI sales agent:** read-only, published products only, through the public endpoints in "Data and API." Neither ever sees a draft or scheduled product, and the AI agent never invents a price, size, or claim beyond what these endpoints return (specs/ai-agent-guardrails.md).

## Behaviour (numbered, testable)
1. A **product** has: title and description in Bangla and English, category (one of the six R1 categories: jeans, wide-leg and palazzo, baggy and cargo, T-shirts, shirts, tops), fit, fabric composition, fabric weight, care notes, and the QC fields shown on the product page (QC date, fabric composition/weight, stitching notes — plain admin-entered fields in R1; once a Lots/purchasing feature exists it can populate these instead of the admin typing them per product, but that link is out of scope here). Status is `draft`, `published`, or `scheduled` (with a `scheduled_publish_at`).
2. A product has one or more **variants** — the sellable unit, keyed by size and colour, each with its own SKU, price, and optional compare-at price (shown only if the item was genuinely sold at that price — the compare-at value is a plain admin-entered field in R1; enforcing that it was a real past price is a store-policy/audit matter, not something the schema checks). Each published variant maps 1:1 to one `specs/stock-reservation.md` `product_variants`/`variant_stock` row — Catalog owns the variant's identity (SKU, size, colour, price); Inventory owns its stock.
3. A product can be **published** only if: it has at least one variant, at least one photo, a title and description in both languages, and passes the brand-name guard (#5). Publishing with any of these missing is rejected with a specific error, not a silent partial-publish.
4. A **scheduled** product auto-publishes at `scheduled_publish_at` via a scheduled job; the job re-checks #3 at publish time (content or stock may have changed since scheduling) and, if a check now fails, leaves it in `draft` and flags it for admin attention rather than publishing something broken.
5. **Brand-name guard:** an editable list of blocked terms (foreign brand names). Every publish/update attempt checks the product's title, description, tags, and image alt text (both languages) against the list, case-insensitively. Any match blocks the save/publish with the matched term shown to the admin. The same list and check are exposed as a port so the AI sales agent's own output can be screened against it (specs/ai-agent-guardrails.md) — there is exactly one list and one matching function, not a copy per caller.
6. **Media:** each product has an ordered list of images (drag-and-drop reordering in the admin) and an optional short video, each with alt text in both languages. Uploaded images are resized/compressed server-side on upload (so the client never ships an uncompressed multi-MB original) and stored in the project's object storage (Backblaze B2 or Cloudflare R2, per the low-cost-hosting decision — not local disk, which wouldn't survive a redeploy or scale past one instance). A product cannot publish with zero images (#3).
7. **Measured size chart:** a reusable entity (measurements per size for a given style shape, in cm and inches, plus the model's height and size worn) that a product links to — the PRD's "reused across similar styles" means many products can point at the same chart; editing a chart updates what every linked product shows, there is no per-product copy to drift.
8. **Categories** are a fixed R1 list (the six named above), not a free-form taxonomy — creating new ones is a code change in R1, matching the PRD's "categories in R1; drop pages with a launch time and quantity cap in R2" (drop pages themselves are out of scope here).
9. **SEO fields** (URL slug, meta title, meta description, in both languages) are set per product; the slug is unique and immutable once published (changing a live URL breaks shared links and search rankings) — editing a published product's slug is blocked; unpublish-edit-republish is the escape hatch if it's truly needed.
10. **Storefront listing** (`GET /catalog/products`) filters by category, size-in-stock, fit, colour, fabric, and price range, and sorts by newest or price — "size in stock" is computed by joining each variant against Inventory's current `available` count at read time; Catalog never caches or duplicates that number.
11. **Storefront detail** (`GET /catalog/products/:slug`) returns the full product plus its variants with each variant's live stock status (in stock / sold out) via the same join as #10 — never a stale, catalog-owned copy of availability.
12. Every price returned to a customer-facing or AI-agent-facing caller is in integer poisha (AGENTS.md); display formatting to whole taka happens at the edge, never in stored data.
13. Deactivating/deleting a product or variant that still has open (unresolved) stock reservations is blocked — same rule as `specs/stock-reservation.md` #Edge cases, enforced from the Catalog side by checking Inventory before allowing the change.

## Data and API (tables, endpoints, events)
**`categories`**: `id`, `slug`, `name_bn`, `name_en`. Seeded with the six R1 categories; no admin "create category" endpoint in R1 (#8).

**`size_charts`**: `id`, `name` (admin-facing label), `measurements` (jsonb: per-size rows of waist/hip/rise/inseam/thigh/length in cm and inches), `model_height_cm`, `model_size_worn`.

**`products`**: `id`, `slug` (unique), `category_id` (FK), `title_bn`, `title_en`, `description_bn`, `description_en`, `fit`, `fabric_composition`, `fabric_weight_gsm`, `care_notes_bn`, `care_notes_en`, `qc_date`, `qc_stitching_notes`, `size_chart_id` (FK, nullable), `status` (`draft` | `published` | `scheduled`), `scheduled_publish_at` (nullable), `meta_title_bn`, `meta_title_en`, `meta_description_bn`, `meta_description_en`, `created_at`, `updated_at`.

**`product_variants`** (this is the same table `specs/stock-reservation.md` references — Catalog defines its columns, Inventory owns `variant_stock`/`stock_ledger` rows keyed to it): `id`, `product_id` (FK), `sku` (unique), `size`, `colour`, `price_poisha`, `compare_at_price_poisha` (nullable), `active` (bool).

**`product_images`**: `id`, `product_id` (FK), `url`, `alt_text_bn`, `alt_text_en`, `position` (for ordering), `is_video` (bool, for the one short video slot).

**`blocked_brand_terms`**: `id`, `term`, `added_by`, `created_at`. Checked case-insensitively; no `UPDATE`/`DELETE` restriction (unlike the stock/audit ledgers) since this is an editable allow/deny list, not a historical record.

**Admin API:**
| Method & path | Purpose | Access |
| --- | --- | --- |
| `GET/POST /admin/catalog/products` | List/create products | Full: Owner/Manager/Content editor; View: Order desk/Packer/Support |
| `GET/PATCH/DELETE /admin/catalog/products/:id` | Read/update/delete a product | Same as above |
| `POST /admin/catalog/products/:id/publish` | Publish now (runs #3 checks) | Full: Owner/Manager/Content editor |
| `POST/PATCH/DELETE /admin/catalog/products/:id/variants` | Manage variants | Full: Owner/Manager/Content editor |
| `POST /admin/catalog/products/:id/images` | Upload + reorder images | Full: Owner/Manager/Content editor |
| `GET/POST/DELETE /admin/catalog/blocked-terms` | Manage the brand-name guard list | Owner/Manager only |
| `GET/POST/PATCH /admin/catalog/size-charts` | Manage reusable size charts | Full: Owner/Manager/Content editor |

**Public/storefront API:**
| Method & path | Purpose | Auth |
| --- | --- | --- |
| `GET /catalog/products` | Filtered, sorted listing of published products with live stock status | Public |
| `GET /catalog/products/:slug` | Product detail with variants, live stock status, size chart | Public |
| `GET /catalog/categories` | The six categories | Public |

**Internal port** (not HTTP): `checkBrandNames(text[]): { blocked: boolean; matchedTerm?: string }` — used by the publish check (#5) and by `specs/ai-agent-guardrails.md`'s output screening.

**Events:** `product.published`, `product.unpublished`, `product.publish_blocked` (brand-name match).

Cross-reference: variant stock, reservation and the stock ledger → `specs/stock-reservation.md`. AI agent's read-only use of this catalog and the shared brand-name check → `specs/ai-agent-guardrails.md`.

## Edge cases and failure paths
- Publishing a product with a variant whose SKU collides with another product's variant → rejected (SKU is globally unique, not just unique per product).
- A scheduled product's publish job runs while it's missing a now-required field (e.g. an image was deleted after scheduling) → stays `draft`, flagged for admin attention, not silently published incomplete.
- Editing a published product's slug → blocked; the admin must unpublish, change it, and republish.
- Brand-name guard list is edited (term removed) after a product was blocked → the admin must re-attempt publish; removing a term never auto-publishes anything.
- A variant is deactivated while it has open reservations → blocked, per #13, with a clear error naming the open order count.
- Uploading a non-image/non-video file, or a file over the configured size limit → rejected before it reaches object storage, with a clear error.
- Two admins edit the same product concurrently → last write wins is acceptable for R1 (no optimistic-locking requirement); flagged as a known limitation, not a crash.
- A size chart is deleted while products still link to it → blocked; a chart can only be deleted once nothing references it.

## Security notes (authorization, input, abuse)
- Every admin catalog write checks role (per the permissions table) and is audit logged with before/after values (AGENTS.md, PRD's "every change to prices... records who, what, when").
- Public endpoints never return a `draft` or `scheduled` product, under any filter or direct slug/id lookup — this is checked server-side on every read, not hidden only by the storefront UI.
- Uploaded media is validated server-side (file type, size, dimensions) before storage; never trust the client-sent MIME type alone.
- The brand-name guard runs server-side on every publish/update, including ones made through a future bulk-import tool or the AI agent's own content-suggestion path (if any) — there is no write path that skips it.
- Price and stock shown to the customer or the AI agent always come from this spec's live join (#10, #11), never a value the client or the agent supplies.

## Acceptance criteria (checklist)
- [ ] A product cannot publish without at least one variant, one image, bilingual title/description, and a clean brand-name check.
- [ ] A published product's slug cannot be changed without unpublish/republish.
- [ ] SKU is globally unique across all products' variants.
- [ ] Public endpoints never expose a draft or scheduled product.
- [ ] Storefront listing/detail stock status always reflects Inventory's current `available` count, never a cached Catalog-owned copy.
- [ ] The brand-name guard list and check are the same function/data the AI agent uses — verified by code reference, not duplicated logic.
- [ ] All prices are stored and transmitted as integer poisha.
- [ ] A size chart cannot be deleted while a product still links to it.
- [ ] A variant with open stock reservations cannot be deactivated.

## Test cases
1. Publish a product missing an image → rejected with a specific "at least one image required" error.
2. Publish a product whose title contains a blocked brand term → rejected, matched term shown to the admin.
3. Create a variant with a SKU already used by another product → rejected.
4. Scheduled product's publish time arrives, but a required field is now missing → stays draft, admin notified; a second scheduled product with all fields intact publishes normally at its time.
5. `GET /catalog/products/:slug` for a draft product's slug (direct, no auth) → 404, not the product data.
6. Variant's stock goes from available to sold-out between two listing-page loads → the second load reflects the new status (no cached staleness).
7. Attempt to change a published product's slug → rejected; unpublish, change, republish succeeds.
8. Content editor attempts to edit the blocked-brand-terms list → rejected (Owner/Manager only); Content editor editing a product's title → succeeds.
9. Delete a size chart still linked to a published product → rejected.
10. Deactivate a variant that has an open reservation → rejected with the open-order count in the error.

## Out of scope
- Purchase lots, landed-cost calculation, and the QC record's link to a specific lot — see `specs/stock-reservation.md`'s "Out of scope" (the QC fields here are plain admin-entered text/dates in R1, not sourced from a lots feature).
- Drop pages with launch time and quantity cap, CSV import/export, brand watermarking on images (all R2).
- Size advisor and review-based fit feedback (R2/R3).
- Stock ledger, reservation, and adjustment mechanics — see `specs/stock-reservation.md`.
- AI agent's reasoning and guardrails beyond the shared brand-name check — see `specs/ai-agent-guardrails.md`.
