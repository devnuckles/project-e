# Queen's Export

Web app for a Bangladesh ladies' export-quality fashion brand: a Bangla/English storefront, an admin panel for stock/orders/couriers, and an AI sales agent on Messenger, Instagram and WhatsApp. Retail first; wholesale is a later phase (R4). See `docs/PRD.md` for the full product plan.

## Layout

```
queens-export/
├── apps/
│   ├── web/          Storefront (Next.js, TypeScript, Tailwind, Bun) — skeleton, features pending specs
│   ├── admin/        Admin panel (Next.js, TypeScript, Tailwind, Bun) — separate app/deploy from web, staff-auth only
│   └── api/          Backend API and workers (NestJS, TypeScript, Bun, Postgres, Redis) — skeleton, features pending specs
├── packages/         Shared code between apps/*, as a Bun workspace (brand tokens, small pure helpers)
├── brand/            Brand kit, usage guide and mockups (source of truth for all visual assets)
│   ├── brand-kit/    Logos, icons, colours, fonts, print and social assets
│   ├── mockups/      Flat illustrated presentation mockups
│   └── README-BRAND-GUIDE.md
├── docs/             PRD (source of truth), TRD, design system, release notes
├── specs/            One file per feature, from specs/_TEMPLATE.md
├── deploy/           Dockerfiles, compose, Caddyfile, deploy and backup scripts, VPS setup
├── .github/workflows/  CI and CD (GitHub Actions)
├── .claude/          Project-level Claude Code agents and skills
├── CLAUDE.md / AGENTS.md  Engineering standard and process, read by Claude Code automatically
├── SETUP.md          Install, daily workflow, release and deploy steps
├── CHANGELOG.md
└── _archive/         Superseded files kept for reference only
```

## Where to start

1. Read `docs/PRD.md` (what to build and why) and `SETUP.md` (how this project runs day to day).
2. Next documents to write, in order: `docs/TRD.md` (architecture, data model, hosting, integrations), then `docs/design-system.md` (tokens, components, page patterns), then the R1 specs in `specs/` (checkout, stock reservation, courier booking, AI agent guardrails first).
3. Only after a spec exists does code go into `apps/web/`, `apps/admin/` or `apps/api/` — see AGENTS.md, "Never start a feature without a spec."

## Brand quick reference

Colours (`brand/brand-kit/08-brand-guidelines/colors.json`): Midnight `#1E0B36`, Deep orchid `#D61A7F`, Orchid pink `#FF4FA3` (dark backgrounds only), Violet `#7C3AED`, Petal `#FFF1F7`. Fonts: Jost (headings), Cormorant Garamond Italic (editorial accents), Hind Siliguri (Bangla), Inter (body, not in the kit — load from Google Fonts). Full rules in `brand/README-BRAND-GUIDE.md` and `.claude/skills/queens-export-dev/SKILL.md`.
