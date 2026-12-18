# Spec: SEO (sitemap, robots, metadata, structured data, canonical/OG tags)
PRD reference: "Customer web app: requirements → Storefront and discovery" (SEO bullet); "Admin panel: requirements → Catalog" (SEO fields bullet); "Non-functional requirements" SEO row ("server-rendered category and product pages, Product and Review structured data, sitemap, Bangla and English language tags, Core Web Vitals in the passing range"); AGENTS.md non-negotiable rules (no fake reviews or stats). Extends `specs/catalog.md` (its SEO fields are already built; this spec covers the storefront-rendering half that wasn't).
Status: draft

## Goal (one sentence)
Make every public page server-rendered with real, per-page titles/descriptions, clean sharable link previews on Facebook/Messenger/WhatsApp, and honest structured data — so this market's actual traffic (social shares, search) lands on a page that looks complete, without ever fabricating a rating or review that doesn't exist.

## Users and permissions
- **Owner, Manager, Content editor:** can already set `meta_title_bn/en` and `meta_description_bn/en` per product via `specs/catalog.md`'s existing admin API — this spec adds the admin **form fields** for them (the backend columns, DTOs and repository mapping already exist end-to-end; only the admin UI never surfaced them) and renders them on the storefront, which also doesn't happen yet.
- **Customer / search crawler / social-link-unfurler:** read-only; every public page is server-rendered (Next.js App Router Server Components, already the project's default) so a crawler or an unfurling bot gets full HTML with no client-side-only content.

## Behaviour (numbered, testable)
1. **Per-product metadata:** `generateMetadata` on `/products/[slug]` uses `meta_title_en`/`meta_description_en` when set, else falls back to the product's title/description (already partly done — this spec's gap is the admin form to set those fields, plus Open Graph/Twitter tags and canonical, which the current `generateMetadata` doesn't set).
2. **Per-category metadata:** the `/products` route (filtered by `?category=<slug>` — see `apps/web/src/app/products/page.tsx`'s documented choice to keep one flat route rather than `/products/[category]` for R1) gets its own `generateMetadata` keyed off the resolved category: title like "{Category name} — Queen's Export", description naming the category, canonical pointing at the category's own `?category=` URL (not the bare `/products` URL) so search engines don't see every filtered view as a duplicate of the unfiltered listing.
3. **Canonical tags:** every public page (home, `/products`, `/products?category=<slug>`, `/products/[slug]`) sets `alternates.canonical` to its own clean absolute URL built from `NEXT_PUBLIC_SITE_URL` (already used in `layout.tsx`'s `metadataBase`) — sort/page query params are never part of the canonical URL (they don't change the substantive content enough to deserve a distinct canonical per PRD's "clean URLs" NFR).
4. **Open Graph + Twitter Card:** home, category and product pages set `openGraph` (`title`, `description`, `images`, `type`) and `twitter` (`card: "summary_large_image"`, mirroring the OG fields) — product pages use the product's first real photo (never a placeholder graphic) when one exists, falling back to the shared `/brand/og-image-1200x630.png` (already the root layout's default) when it doesn't, exactly like `ProductImage`'s existing "no real photo yet" fallback logic.
5. **JSON-LD `Product` schema** on product pages: `name`, `image` (real photo URLs only), `price`/`priceCurrency: "BDT"`, `availability` from live stock status — this already exists in `apps/web/src/app/products/[slug]/page.tsx`; this spec only adds `sku` per offer (already present) and leaves it otherwise as-is. **No `AggregateRating`/`Review` node is ever added** — there is no real review system (PRD review feature is R2), and emitting one would be fabricated data under AGENTS.md's "no fake reviews or stats" rule, regardless of how common that schema type is elsewhere.
6. **JSON-LD `BreadcrumbList`** on category views (`/products?category=<slug>`): Home → Shop → {Category name}, each with its real canonical URL.
7. **`sitemap.ts`** (Next.js native `MetadataRoute.Sitemap`): one entry for home, one for the plain `/products` listing, one per category (`/products?category=<slug>`, from `GET /catalog/categories`), and one per published product (`/products/[slug]`, from `GET /catalog/products` — published only, which that endpoint already guarantees per `specs/catalog.md` #10). `lastModified` uses the product's `updatedAt`. If a `(policies)`/static policy-pages route group exists by the time this ships (a separate in-flight piece of work), its pages are included too; this spec does not create that route group.
8. **`robots.ts`** (Next.js native `MetadataRoute.Robots`): allows all public paths, disallows nothing customer-facing exists to hide in R1 (no `/admin` route lives in this app — that's `apps/admin`, a separate deploy/origin), and points `sitemap` at the generated sitemap URL.
9. **Fetch failures never crash metadata generation:** every `generateMetadata` wraps its data fetch in a try/catch (the product page already does this) and falls back to the root layout's default title/description/OG image rather than throwing — a down API must never turn into a 500 on page `<head>` generation.

## Data and API (tables, endpoints, events)
No new tables or endpoints — this spec is entirely storefront-rendering plus two new Next.js native routes. It reads fields `specs/catalog.md` already defined and exposed:
- `GET /catalog/products/:slug` → `metaTitleEn`, `metaDescriptionEn` (already in `ProductSummary`, `apps/web/src/lib/catalog-api.ts`).
- `GET /catalog/products` and `GET /catalog/categories` → used to enumerate sitemap entries.

**New files, no backend changes:**
| File | Purpose |
| --- | --- |
| `apps/web/src/app/sitemap.ts` | Native sitemap route (#7) |
| `apps/web/src/app/robots.ts` | Native robots route (#8) |

**Admin form fields added** (no new endpoints — `PATCH /admin/catalog/products/:id` already accepts these fields per `specs/catalog.md`'s `UpdateProductDto`): `metaTitleEn`, `metaTitleBn`, `metaDescriptionEn`, `metaDescriptionBn` added to `apps/admin/src/lib/validation.ts`'s `productFormSchema` and both product admin forms (`products/[id]/page.tsx`, `products/new/page.tsx`).

Cross-reference: product/category fields and their admin write path → `specs/catalog.md` (SEO fields already defined there, ##9/API table). Badge rendering on the same product cards this touches → `specs/merchandising.md`.

## Edge cases and failure paths
- A product has no `meta_title_en`/`meta_description_en` set → falls back to `productTitle(product)` / the product's plain description (already the product page's behaviour); the sitemap and OG tags use the same fallback chain, never an empty `<title>`.
- The catalog API is unreachable when `sitemap.ts` runs (build time or a dynamic request) → the sitemap returns the static entries it can still build (home, `/products`) and omits per-product/per-category entries rather than failing the whole route; logged, not thrown to the client.
- A category has zero published products → it still gets a sitemap entry and its own canonical/breadcrumb (it's a real, valid URL, just currently empty — matches `specs/merchandising.md`'s "no products in {category}" empty state already in `products/page.tsx`).
- A product's only photo is the `LoggingMediaStorage` placeholder (`about:blank#...`, not a real `http(s)` URL) → Open Graph/JSON-LD `image` fields fall back to the shared default OG image rather than emitting a broken/non-fetchable image URL to Facebook's crawler (same `isRealPhoto` test `ProductImage` already uses).
- `NEXT_PUBLIC_SITE_URL` is unset in an environment → `layout.tsx`'s existing `metadataBase` already falls back to `http://localhost:3000`; canonical/sitemap URLs inherit that same base rather than introducing a second, divergent default.

## Security notes (authorization, input, abuse)
- Every surface here is public, read-only rendering of already-public data (published products/categories) — no new authorization boundary is introduced.
- JSON-LD and meta tag values are built from server-fetched data and serialized with `JSON.stringify` into a `dangerouslySetInnerHTML` script tag exactly as the product page already does — this is safe because the values are structured data, not raw HTML/script from an untrusted source, and `JSON.stringify` escapes `</script>`-breaking sequences; no admin-entered free-text field is ever concatenated directly into page HTML outside of React's normal (auto-escaping) rendering.
- `sitemap.ts`/`robots.ts` reveal nothing not already public (published product/category URLs) — no draft/scheduled product leaks, since the same `specs/catalog.md` #10 published-only guarantee the storefront listing already relies on is the data source here too.

## Acceptance criteria (checklist)
- [ ] Every public page (home, `/products`, `/products?category=`, `/products/[slug]`) has a non-default `<title>`/meta description and a canonical tag pointing at its own clean URL.
- [ ] Sharing a product link on Facebook/WhatsApp/Messenger shows a real photo (when one exists), the product's title and price-bearing description — not a bare URL and not the site-wide default image when a real photo exists.
- [ ] `sitemap.ts` lists home, the plain shop listing, all six categories, and every currently-published product, with no draft/scheduled product present.
- [ ] `robots.ts` allows crawling and references the generated sitemap.
- [ ] Product pages carry `Product` JSON-LD with real price/availability and never an `AggregateRating`/`Review` node.
- [ ] Category views carry `BreadcrumbList` JSON-LD.
- [ ] The admin product form has visible fields for meta title/description (EN and BN) that round-trip through the existing `PATCH /admin/catalog/products/:id`.
- [ ] A catalog API outage during sitemap generation degrades to a partial sitemap, not a 500.

## Test cases
1. Set a product's `metaTitleEn`/`metaDescriptionEn` in the admin form → `/products/[slug]`'s rendered `<title>` and meta description reflect them; clearing them falls back to the product's own title/description.
2. Load `/products/[slug]` for a product with zero images → OG/JSON-LD image falls back to the default OG image, no broken image reference.
3. Load `/products?category=jeans` → canonical tag is the category URL (not `/products`), and `BreadcrumbList` JSON-LD shows Home → Shop → Jeans.
4. `GET /sitemap.xml` → contains one `<url>` per published product and none for a draft/scheduled one.
5. Stop the API, then load `/sitemap.xml` → still returns 200 with the static entries, not a 500.
6. Load `/robots.txt` → allows `/`, references `/sitemap.xml` with the correct absolute host.
7. Share a product URL into a WhatsApp/Facebook debugger/unfurler tool → preview card shows the product photo, title and description (manual verification, not an automated test).

## Out of scope
- Bangla-language SEO fields/content (PRD asks for both languages; this pass is English-only per the English-first storefront state today — `meta_title_bn`/`meta_description_bn` columns and admin fields are added for completeness since the DB already has them, but no Bangla rendering/hreflang tag is built here — flagged gap, not silently dropped).
- `AggregateRating`/`Review` structured data (no real review system exists yet; R2; AGENTS.md).
- Meta Pixel / GA4 / Conversions API (separate "Ad attribution" PRD item, not this spec).
- Google Merchant Center product feed (PRD names this as potential R3 follow-on to GA4/Search Console, not part of sitemap/robots here).
- A dedicated `/products/[category]` path-based route (would be a bigger routing change than this pass's budget; the existing query-param category view gets full metadata/breadcrumb treatment instead, per #2).
