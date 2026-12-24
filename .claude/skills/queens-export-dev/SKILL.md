---
name: queens-export-dev
description: Build the Queen's Export web app (storefront, admin, AI sales agent) to one compact standard: brand, anti-slop UI, Next.js, backend safety, QA gates. Use for any code or UI task in this project.
---

# Queen's Export dev standard

Project: Bangladesh ladies' export-quality fashion. Retail first (BDT, COD-heavy, mobile-first, traffic from Facebook and WhatsApp). Wholesale is R4, later.
Source of truth: docs/PRD.md, then docs/TRD.md and specs/. Read only the section you need. Never paste whole docs into the chat.
Stack comes from the TRD. If it is missing, default to Next.js App Router, TypeScript strict, Tailwind, Postgres.

## Workflow
PRD, TRD, spec, design, verify, build. Before coding a feature: read its spec, list acceptance criteria, and if there is no spec write a short one first (specs/_TEMPLATE.md). One feature per session, small diffs. Write tests for money, stock and order status. Before saying done: typecheck, lint, tests, then the Done checklist below. For backend and security work also follow queens-export-backend-security. At the end of a feature follow queens-export-release-notes.

## Theme tokens (semantic names only, never raw hex or brand names in components)
- Use `background`, `foreground`, `card`, `muted`, `muted-foreground`, `border`, `input`, `ring`, `primary`, `primary-hover`, `secondary`, `accent`, `inverse`, `destructive`, `success`, `warning` (each with `-foreground` where relevant). Values live once in `packages/tokens/themes.ts`; see docs/design-system.md.
- Storefront themes (Queen's Classic default, Clean Neutral, Eid Festive) are picked in admin Settings, so storefront markup must never assume a specific colour. Admin uses its own fixed neutral theme.
- `primary` is for primary actions only. Neutral base everywhere else; no brand colour as wallpaper.
- Brand palette behind Queen's Classic: Midnight #1E0B36, Deep orchid #D61A7F, Orchid pink #FF4FA3 (dark backgrounds only), Violet #7C3AED, Petal #FFF1F7.
- Fonts: Plus Jakarta Sans (`font-heading`), Inter (`font-sans`, body), Hind Siliguri (Bangla, automatic fallback in both stacks). Loaded with next/font/google.
- Logo: use the supplied SVGs from `brand/brand-kit/01-logo/` (see `brand/README-BRAND-GUIDE.md` for which variant to use where). Never redraw, recolour or stretch. Favicons and app icons come from `brand/brand-kit/02-icons-favicon/`; website header/OG images from `brand/brand-kit/06-ecommerce/website/`.

## UI rules (anti-slop)
- No default Tailwind palette, no purple-blue gradient hero, no icon-in-circle feature grids, no cards inside cards, no emoji as icons.
- No lorem ipsum, fake reviews, fake stats or stock photos of other brands. Real product photos are the hero.
- One accent colour per screen. 4px spacing grid. A small fixed scale for type, radius and shadow.
- Every component has hover, focus-visible, disabled, loading, empty and error states.
- Text contrast 4.5:1 or better. Tap targets 44px or larger. Semantic HTML. Visible focus. Honour prefers-reduced-motion.
- Motion: 150 to 250ms ease-out, transform and opacity only.
- Bangla: line-height 1.6 or more, test long strings, never truncate prices or sizes. Prices as ৳1,290.
- Shop patterns: 2-column grid on mobile. Size chips show per-size stock (sold out is struck through, low stock is flagged). Sticky add-to-cart bar on mobile. One-page COD checkout with the delivery charge shown before submit. WhatsApp and Messenger help button. Size guide in cm. Return policy near the buy button.

## Frontend engineering
- Server Components by default. Client components only for interactivity.
- next/image with sizes, AVIF or WebP. next/font. Metadata API plus Product JSON-LD.
- Fetch in parallel, no waterfalls. Dynamic import heavy widgets.
- Validate forms with zod on client and server.
- Targets on mobile 4G: LCP under 2.5s, Lighthouse 90 or more.

## Backend rules (short; the full version is in queens-export-backend-security)
- Validate input at the boundary. Authorize every route and record. Secrets only in env.
- Money as integers (poisha). Stock per size variant in an immutable ledger, reserved in a transaction, never oversold.
- Orders take an idempotency key. Status changes only through the PRD flow. No packing before confirmation.
- Webhooks verify signatures and are replay-safe. Admin actions are audit logged.

## AI sales agent rules
- Answer only from catalog, stock and policy tools. Never invent price, stock, discount or delivery date.
- Hand over to a person for complaints, refunds, payment problems, anger or low confidence.
- Disclose that it is a bot. Respect the Meta 24-hour window and WhatsApp template rules.
- Never ask for card number, PIN or OTP in chat. Link each chat to the customer and order.

## Done checklist
1. Typecheck, lint and tests pass.
2. Checked at 375px and at desktop width.
3. Keyboard works, focus visible, contrast passes.
4. No raw colours, loading, empty and error states exist.
5. Security pass: authorization, input, secrets.
6. Stock and order edge cases tested.
7. Docs, specs and CHANGELOG updated.

## Token habits
Read only the files and doc sections needed. Do not re-read unchanged files. Summarise instead of pasting. Keep replies short. Ask only when blocked.
