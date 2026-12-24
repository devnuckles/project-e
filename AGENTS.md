# Queen's Export: agent guide

Web app for a Bangladesh ladies' export-quality fashion brand: customer storefront, admin panel and an AI sales agent for Facebook, Instagram and WhatsApp. Retail first (BDT, cash on delivery, mobile-first). Wholesale is later (R4).

## Where things are
- docs/PRD.md is the source of truth. Then docs/TRD.md, docs/design-system.md and specs/ (one spec per feature, from specs/_TEMPLATE.md).
- Read only the section you need. Do not paste whole documents into the chat.
- CHANGELOG.md and docs/releases/ hold release notes.

## Process (AI-driven development)
PRD, TRD, specs, design, verify, build. Never start a feature without a spec. If scope changes, update the PRD first.
One feature per session, small diffs, tests for money, stock, order status, auth and webhooks.

## Commands
Layout: apps/web/ (storefront, Next.js), apps/admin/ (admin panel, Next.js — separate app and deploy from web, always behind staff auth) and apps/api/ (backend). Shared brand tokens and small pure helpers live in packages/ (Bun workspace), consumed by both frontends. Each app has the scripts typecheck, lint, test and build; api also has migrate and a /health endpoint. Update this section if the TRD changes the stack. Run typecheck, lint and tests before saying a task is done.
Deploy files: deploy/ (Dockerfiles, compose, Caddyfile, deploy.sh, backup.sh, VPS-SETUP.md) and .github/workflows/ (ci.yml, deploy.yml).

## Non-negotiable rules
- Stock is per size variant, in an immutable ledger, reserved inside a transaction. Never oversell.
- Money is stored as integers (poisha), never floats.
- Orders use an idempotency key. Status moves only through: Pending confirmation, Confirmed, Packed, Dispatched, Delivered (exits: Cancelled, Refused, Exchange). Nothing is packed before it is confirmed.
- Every route checks authentication, authorization and record ownership. Admin actions are audit logged.
- Verify signatures on every webhook and confirm payments server-side. Never trust browser redirects.
- No secrets in code, logs or the client. Mask phone and address in logs.
- The AI sales agent answers only from catalog, stock and policy tools, never invents prices or stock, never asks for card, PIN or OTP, and hands over to a person for complaints, refunds and payment problems.
- UI uses semantic theme tokens only (`bg-background`, `text-muted-foreground`, `bg-primary`, etc., defined once in `packages/tokens`), never raw hex or the default Tailwind palette. Brand palette behind the themes: Midnight #1E0B36, Deep orchid #D61A7F, Orchid pink #FF4FA3 (dark backgrounds only), Violet #7C3AED, Petal #FFF1F7. The brand colour is an accent for primary actions, not a background everywhere. Storefront themes are switchable from admin Settings; admin has one fixed neutral theme (docs/design-system.md). Fonts: Plus Jakarta Sans (headings/UI), Inter (body), Hind Siliguri (Bangla). No purple-blue gradient heroes, no fake reviews or stats. Never redraw the logo; use the files in `brand/brand-kit/` (guide: `brand/README-BRAND-GUIDE.md`).

## Definition of done
Typecheck, lint and tests pass. Checked at 375px and desktop. Keyboard and contrast pass. Loading, empty and error states exist. Security checklist passes. CHANGELOG.md updated.

## Roles
- backend-engineer: builds server features from a spec.
- security-reviewer: read-only security review before merging.
- ui-reviewer: checks screens against the brand and anti-slop rules.
- release-manager: updates CHANGELOG.md and release notes.
- devops-engineer: Dockerfiles, CI/CD, backups and VPS deployment.
