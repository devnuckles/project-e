# UX Audit: Queen's Export storefront + admin (live, post-redesign)

**Perspective**: UX Engineer
**Date**: 2026-12-24
**Target**: Live local Docker dev stack (not a plan) — `http://localhost:3000` (storefront) and `http://localhost:3001` (admin), full seeded demo data (14 products, 2 banners, 1 coupon), just after this session's design-system + home-layout + storefront-polish work landed.

## Plan Summary
The storefront and admin were redesigned around a shared token set (`docs/design-system.md`) and a new admin-manageable home-page layout. From a user's seat: the storefront looks intentional and on-brand (not generic Tailwind defaults) but has real discoverability/layout gaps that undercut the "premium" feel; the admin's individual screens are clean and consistent, but its navigation doesn't scale and one Settings gap leaks raw placeholder text to real customers.

## User Journey Map

**Customer: browse → product → cart → checkout**
| Step | Trigger → Action | Feedback | Status |
|---|---|---|---|
| Home | Load `/` | Hero, trust strip, categories, new arrivals, best sellers render in order | OK |
| Shop | Click "Shop" / a category tile | Listing grid + filter pills + sort + pagination | WARN — category-pill row is clipped/overflowing at both breakpoints (Critical #2) |
| Product detail | Click a product card | Gallery, price, size chips, description, order buttons once a size is picked | OK (WARN on desktop: empty void under description, Rec #4) |
| Add to cart | Pick size → "Add to cart" | Navigates/update not visually distinct from page load in my pass — did not catch an explicit toast/confirmation | WARN, see Recommendations |
| Cart | Add item, go to `/cart` | Item, qty stepper, subtotal, "Proceed to checkout" | OK |
| Checkout | Go to `/checkout` with item in cart | Form renders; submit button correctly disabled until required fields are valid | OK |
| Checkout, empty cart | Go to `/checkout` with nothing in cart | Clear "Add something to your cart before checking out" message + CTA, no crash/blank form | OK |

**Staff: login → manage home layout**
| Step | Trigger → Action | Feedback | Status |
|---|---|---|---|
| Login step 1 | Enter email/password → Sign in | Button becomes "Please wait…" | OK |
| Login step 2 | Enter TOTP → Verify | Transitions to dashboard | OK |
| Dashboard | Land on `/` | Real stat cards (today's orders/revenue, pending confirmation, low stock) | OK |
| Navigate | Find "Home layout" in nav | Present, but buried in a ~20-item flat, ungrouped nav | WARN (Critical #3) |
| Reorder | Click "Move … up" on a section | List reorders instantly, client-side | OK |
| Save | Click "Save changes" | "Saved." banner appears, persists after reload | OK |

## Verdict: APPROVE WITH CHANGES

## Critical Issues (Must Fix)
| # | Issue | Step in Journey | Impact on User | Fix |
|---|-------|----------------|----------------|-----|
| 1 | Store & legal settings (trade licence, business id, contact email/address, all three bilingual policy texts) are unset, and the storefront footer prints the literal instructional placeholder — `[Trade licence number — add in Settings]`, `[Business ID — add in Settings]`, `[Contact phone/email — add in Settings]` — on **every single page**, visible to real customers | Every page footer | Reads as a broken/unfinished site, directly undercuts the premium-retail feel this redesign was for; exposes an internal "TODO" instruction to the public | Omit each unset field/segment from the rendered footer entirely (same pattern already used correctly for the WhatsApp/Messenger order buttons — hidden until configured), instead of printing a bracketed admin instruction |
| 2 | Shop page's category-filter-pill row has no overflow handling: at 375px it's clipped mid-pill ("Shirts" cut off, no scroll affordance visible); at 1440px it runs past the last category ("Wide-leg and pa…") before the sort links, with no visible way to reach the clipped item | Shop/listing page, both breakpoints | Several real category filters are effectively undiscoverable/unreachable — a core navigation path is broken, not just visually rough | Either wrap the pills onto a second line, or make the row an explicitly horizontally-scrollable region with a visible scroll affordance, consistently at both breakpoints |
| 3 | Admin's top nav is one flat, ungrouped list of ~20 links (Dashboard, Orders, Blocklist, Products, Banners, Home layout, Reports, Staff, Store & legal, Couriers, Delivery zones, Shipping, Coupons, Payments, Message templates, Tracking, Release notes, Feature flags, Change password). At 375px it fills multiple screens of scrolling before any page content appears; at 1440px it's a dense three-row wall with no visual hierarchy | Every admin page, especially on first load/mobile | High cognitive load, poor discoverability (everything looks equally important), and it will keep getting worse — the already-specced AI sales agent inbox/settings/test chat will add 3+ more top-level items | Group into a handful of top-level sections (e.g. Catalog, Orders & Fulfilment, Content, Settings, Reports) with a collapsible/hamburger nav on mobile |

## Recommendations
| # | Issue | Impact | Fix |
|---|-------|--------|-----|
| 4 | Desktop product-detail page leaves a large empty void in the right column below a short description, because the two-column grid's height is driven by the (tall) gallery image | Every product with a short description (all of them in this catalog) looks unfinished/broken on desktop, not just "simple" | Decouple the columns' heights, or give the info column more to show (delivery estimate, policy highlights) so it's never empty |
| 5 | Desktop home hero without a real banner image is a ~620px-tall, almost-empty gradient block with small "Photo coming soon" text — correct per its aspect-ratio spec, but reads as broken rather than "coming soon" as literally the first thing every visitor sees | First impression of the whole site | Either shrink the no-image fallback's height independently of the real-banner aspect ratio, or make the empty state visually busier/more branded |
| 6 | No clear confirmation that "Add to cart" succeeded was visible in my pass (no toast/inline confirmation distinct from the page simply staying put) | A first-time user may click "Add to cart" and not be sure anything happened until they check the cart icon | Add a brief, explicit confirmation (toast, button micro-state, or cart-icon count bump) on add |
| 7 | Home-layout admin screen's "Move up"/"Move down" buttons for a section already at the top/bottom of the list don't show an obviously different (disabled) visual state in the screenshot | Staff may click a no-op button and wonder if it's broken | Verify/strengthen the disabled-state contrast for boundary items |

## Nice-to-Haves
| # | Suggestion | Rationale |
|---|------------|-----------|
| 8 | Home-layout section labels are technical ("HERO / CURRENT DROP", "… RAIL") rather than plain merchant language | Slightly friendlier for non-technical staff |
| 9 | Orders list's search placeholder truncates ("Search by order number, ph…") at 1440px | Cosmetic only |
| 10 | Every product/category image in the demo data is a "Photo coming soon" placeholder | Not a code issue, but it's the single biggest lever for making this look like a real premium store during a walkthrough — more impactful than any further layout tweak |

## Interaction Consistency Check
- Buttons, banners, and form fields are visually consistent across both apps now (shared `danger`/`success` tokens, consistent focus rings, consistent 44px tap targets) — this redesign's core goal is met.
- The home-layout reorder pattern (up/down buttons, not drag-and-drop) matches the existing banners screen's reorder pattern exactly — good internal consistency, no new interaction model introduced.
- The "hidden until configured" pattern (WhatsApp/Messenger order buttons) is the right model and should be applied to the footer's missing-field case (Critical #1) instead of the bracketed-placeholder approach currently used there.

## Verdict Details
- Discoverability: CONCERNS (clipped category filters; sprawling flat admin nav)
- Flow Completeness: PASS (every journey I drove — browse, PDP, cart, checkout, login, reorder+save — completed without a dead end)
- Error Recovery: PASS (empty-cart checkout handled gracefully; disabled submit prevents invalid attempts)
- Feedback & Status: CONCERNS (add-to-cart confirmation unclear; home-layout save feedback is good)
- Consistency: PASS (shared tokens/components hold up across both apps and screen sizes)

## Notes on method
Driven against the real, running stack with a real browser (Playwright, not static screenshots of markup) for the admin login/dashboard/orders/home-layout-reorder/banners/settings flows and the cart-with-item/checkout-with-item flows; plain headless-Chrome screenshots for the simpler storefront pages. Did not drive the Messenger/WhatsApp order-button click-through (needs a real external target) or a full checkout submission (would create a real test order). Screenshots saved under `reviews/shots/` for reference, not committed.
