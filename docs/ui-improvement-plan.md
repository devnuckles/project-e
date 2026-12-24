# UI/UX improvement plan: storefront and admin

Status: **awaiting owner approval** (decisions at the bottom). Nothing here is built yet.

Sources: the live UX audit (`reviews/audit-as-ux-eng.md`, screenshots in `reviews/shots/`) plus four parallel reviews.

| Review | Skills applied |
| --- | --- |
| Storefront visual | frontend-design, nextjs-review, design-critique |
| Interaction and motion | make-interfaces-feel-better, emil-design-engineering, web-animation-design |
| Admin | audit-as-design-eng, web-design-guidelines, design-system |
| Accessibility and performance | audit-as-a11y-eng, audit-as-perf-eng, vercel-react-best-practices |

All of it sits within the binding rules in `.claude/skills/queens-export-dev` and AGENTS.md.

## Design direction: "export boutique"

- Products sit on Petal with generous white space.
- **Midnight is the only dark surface:** announcement bar, hero text panel, footer, admin sidebar.
- **Deep orchid is the single accent per screen, and is used only for actions.**
- Cormorant Garamond Italic is the editorial voice (hero lines, section intros), never labels.
- Violet leaves surfaces and is kept for small info accents only.
- Logo always comes from `brand/brand-kit/`, never redrawn.

## Carousel decision (the missing slider and the visible scrollbar)

**Recommendation: one shared `Carousel` component built on Embla Carousel (`embla-carousel-react`, about 7KB gzipped).** The hero, product rails and product-page gallery all use it.

**Why Embla:**
- It's headless, so it styles with our tokens. Swiper ships its own theme, which fights the brand rules.
- It gives touch drag with momentum, snap, loop, keyboard support and an autoplay plugin.
- **It fits the budget.** Home is 111KB first-load JS against a 200KB target.
- Swiper (about 40KB plus CSS) wastes headroom for features we don't need.

**How the component works:**
- It's a small client component. Slides stay server-rendered and are passed in as children.
- Scrollbar hidden on every track.
- Arrow buttons on desktop, at least 44px, shown only on devices with real hover. Dots on the hero and gallery.
- On mobile, part of the next card shows at the edge so people can tell it scrolls.
- Arrow keys work once it has focus. Screen readers get it labelled as a carousel, with each slide announced as "2 of 5".
- Under reduced motion: no autoplay, instant snap.

**Fallback if the dependency is rejected:** native CSS scroll-snap, a hidden scrollbar, and a small hand-written arrow/dot hook. That's zero dependency, but more code to maintain and weaker drag.

## Phase 0: broken things (fast, no decisions needed)

1. **Footer prints admin placeholders** to customers (for example `[Trade licence number — add in Settings]`). Hide every unset field. Touches `site-footer.tsx`.
2. **Storefront scrolls sideways at 375px.** The header and category filter row are wider than the screen, so the cart icon and filter pills get clipped.
   - Compress the header on mobile.
   - Add `min-w-0` to the filter row and make it a hidden-scrollbar scroll row with edge fades.
   - Add `overflow-x-clip` on the body as a safety net.
   - Touches `site-header.tsx`, `category-filter-nav.tsx` and `products/page.tsx`.
3. **Admin orders list scrolls sideways at 375px**: the meta line doesn't wrap. Touches `orders/page.tsx`.
4. **A developer note shows in the admin product form** ("specs/merchandising.md #1 —"). Remove it.
5. **Admin nav highlights nothing on detail pages** because active matching is exact. Switch to prefix matching. Touches `dashboard-nav.tsx`.
6. **Muted text fails contrast.**
   - `text-midnight/60` is about 3.8:1 and `/40` about 2.6:1, against a 4.5:1 minimum. There are 63 uses across 18 files.
   - Raise the floor for small text to `/70`.
   - Add a `deep-orchid-dark` token for hover states, replacing `deep-orchid/90`, which fails at 4.3:1.
   - Document both in `docs/design-system.md`.

## Phase 1: storefront redesign

**Global**
1. **Header.**
   - A slim Midnight announcement bar ("Cash on delivery across Bangladesh").
   - Categories in the header, with a slide-out menu on mobile.
   - Icon-only cart and account on mobile.
   - A cart badge that gives a short bump when an item is added.
   - Split into a server component plus small client pieces for the badge and account menu.
2. **Footer.** Midnight, with the white logo variant, link columns (Shop, Help, Policies), WhatsApp/Messenger help links, and only the store details that are actually configured.
3. **Add-to-cart feedback.** A slide-in mini-cart or toast showing the item, with View cart / Checkout. Today the only feedback is a 2-second change of button text.
4. **Loading skeletons** shaped like the real content: a new `app/loading.tsx` for home, and `products/loading.tsx` updated to the card shape so nothing jumps.
5. **Motion polish.**
   - Press feedback (`active:scale-[0.97]`, 150ms).
   - Image zoom on hover only on devices with real hover.
   - Image fade-in on load.
   - Equal-width digits on prices and quantities.
   - Balanced line wrapping on headings.
   - Reduced-motion fallbacks everywhere.

**Home**
6. **Hero slider** across all active banners, not just the first: autoplay about 6s, pausing on hover, focus and reduced motion; dots and swipe.
   - With no banner image, use a split layout: a Midnight panel with a Cormorant italic headline and a Deep orchid button, next to a product photo.
   - This replaces today's muddy grey-purple wash.
7. **Category tiles.** 3:4 image tiles using each category's best product photo, with the name over a subtle bottom scrim. This replaces the rainbow of flat colour blocks.
8. **Product rails.** Carousel with desktop arrows and a hidden scrollbar.
9. **Trust strip.** Each item gets a short supporting line ("Every piece checked before it ships"), shown in a row on desktop and a single scroll line on mobile.

**Product card**
10. At most one badge, with Sale first. Sale price shown with the struck-through compare-at price. Title in Inter 14, price in Jost 15 medium.
11. A `sizes` prop, so rail cards stop downloading images about twice the size they display at.

**Product page**
12. A breadcrumb.
13. A swipeable gallery carousel on mobile with dots and an "1/4" counter. Thumbnails on desktop.
14. Delivery and return summary under Add to cart, and the size chart inline.
15. A sticky details column on desktop, and a **sticky add-to-cart bar on mobile**. The dev skill requires this bar, and it's missing today.

## Phase 2: admin redesign

16. **Layout shell.**
    - A fixed 240px Midnight sidebar.
    - A topbar with the logo, page title or breadcrumb, and a user menu (Release notes, Change password, Sign out).
    - A hamburger drawer on mobile.
    - A white page background instead of full-page Petal.
    - List pages widened to about 1280px; detail pages no longer capped at about 672px.
17. **Grouped navigation** replacing 19 flat links:
    - **Overview:** Dashboard, Reports.
    - **Sales:** Orders, Blocklist, Coupons.
    - **Catalog:** Products.
    - **Storefront:** Banners, Home layout.
    - **Settings:** Store and legal, Payments, Couriers, Delivery zones, Shipping, Message templates, Tracking, Staff, Feature flags.
    - Room is left for an Inbox group when the AI agent is built.
18. **New shared components** in `_components/ui.tsx`:
    - `AppShell`/`Sidebar`, `Drawer`, `Breadcrumb`.
    - `DataTable`: sticky header, row link, checkbox column, collapses to cards on mobile.
    - `StatusBadge`, mapped to success/warning/danger/neutral.
    - `Tabs`, `Pagination`, `StickyActionBar`, `StatCard`.
    - `Toast` that screen readers announce, replacing the inline "Saved." text.
    - `Skeleton`, replacing the text-only `LoadingState`.
19. **Orders list.**
    - Columns: phone, district, item count, payment, courier.
    - Risk flags visible on the row, so a blocklisted order stands out.
    - Filters saved in the URL, so a filtered view survives reload and can be shared.
    - Pagination.
    - Status colours mapped properly. Today "Confirmed" is pink and "Pending" is violet.
20. **Order detail.** Risk flags next to the Confirm/Cancel actions, with a warning when confirming a flagged order.
21. **Products list.** Thumbnail, price, total stock, variant count.
22. **Product edit.**
    - Tabs: Details / Images / Variants / SEO. Today it's one long page with an ambiguous "Save changes" halfway down.
    - A sticky save bar.
    - A warning before leaving with unsaved changes.
23. **Dashboard.**
    - Lead with "Needs action" tiles that link through: pending confirmation, ready to dispatch, low stock.
    - Then today's numbers and a recent-orders list.
    - 2 columns on mobile.

## Phase 3: performance and accessibility hardening

24. **Fonts: about 1.1MB of raw TTF loads on every page.**
    - Subset and convert to woff2. Cormorant drops from about 699KB to about 50KB.
    - Stop preloading Cormorant and Hind Siliguri on pages that don't use them.
    - Same fix in admin.
    - Done once at dev time with a font tool; no runtime dependency.
25. Add a reduced-motion block to admin `globals.css` before any admin motion ships.
26. Re-check contrast and keyboard paths on every redesigned screen, at 375px and 1440px.

## How it gets built (design first, as promised)

1. Phase 0 in one small commit.
2. Home and product page redesigned first. **Screenshots at 375px and 1440px go to the owner for approval before the rest of the storefront follows.**
3. Admin shell and nav first, screenshots for approval, then the list, detail and edit pages.
4. Phase 3 alongside, then a final live audit using the same skills to confirm the fixes landed.

Every step keeps typecheck, lint and tests green and CHANGELOG updated, per AGENTS.md.

## Owner decisions

1. **Embla Carousel: approved** (2026-12-24).
2. **Product photos: branded Petal placeholder with a small monogram for now** (2026-12-24). Real photos replace it later.
3. **"Export boutique" direction: rejected.** It leaned luxury, which is the wrong signal for an affordable export store.
4. **Mood: approved (2026-12-24): clean, youthful, trustworthy, a "smart casual denim store".** The business analysis behind it:
   - Customers are women 18–34, arriving from Facebook/Instagram on mid-range Android phones.
   - The product is export surplus at value prices, sold in limited drops.
   - "Trust is the product."
   - So: photos first, fast, honest drop urgency, and trust signals (QC passed, COD, measured size chart) up front. The brand colour is an accent, not wallpaper.
   - Craftyapa (owner reference) is a handmade crochet shop. Borrowed from it: a mobile bottom nav, a delivery estimate on the product page, the WhatsApp order button and a free-delivery threshold badge.
5. **Fonts: approved (2026-12-24).**
   - Plus Jakarta Sans for headings and UI, Inter for body text, Hind Siliguri for Bangla, all loaded via `next/font/google`.
   - Cormorant is dropped from the UI (it can stay in marketing graphics). Jost is replaced.
   - AGENTS.md is updated to match.
6. **Themes: approved (2026-12-24).**
   - Standard role-based colour names (background, foreground, muted, border, primary, accent, inverse, destructive, success, warning), stored as CSS variables. This replaces the earlier direct-brand-class convention.
   - Storefront themes are switchable from admin Settings: Queen's Classic (default), Clean Neutral, Eid Festive.
   - The admin has one fixed neutral theme.
7. **Admin reference: a Figma community "e-commerce dashboard" file.** Figma blocks automated access, so the owner will export its frames as PNGs into `reviews/figma/`. The admin visual shell is finalised against those.
