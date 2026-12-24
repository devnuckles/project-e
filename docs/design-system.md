# Queen's Export: design system

Formalizes the fixed brand (`brand/README-BRAND-GUIDE.md`) into a written-down system both `apps/web` and `apps/admin` build from — shared via `packages/tokens`' Tailwind preset. The brand itself is not up for choice here; this document names the *roles* each brand colour already plays, fills the one real gap (status colours), and writes down the type/spacing/radius rules the codebase already mostly follows, so new work stays consistent instead of drifting.

## Why direct brand tokens, not abstracted role names
Most design systems map brand colours to abstract roles (`primary`, `surface`, `muted`) so the palette can change without touching markup. Queen's Export's palette is small, fixed by the brand guide, and already semantic by name — `midnight` *is* the ink colour, `deep-orchid` *is* the button colour, `petal` *is* the light background. Adding a second layer of names (`bg-surface` instead of `bg-petal`) would cost a rename across dozens of already-correct files for no real flexibility gained, since the brand isn't going to change. This system keeps using the brand token names directly in markup — `bg-deep-orchid`, `text-midnight/70` — and instead adds the few roles that were genuinely missing: status colours.

## Colours

| Token | Hex | Role (from the brand guide) |
| --- | --- | --- |
| `midnight` | `#1E0B36` | Body text, headings, dark backgrounds (header/footer/hero sections only — not a toggleable dark mode, see below) |
| `deep-orchid` | `#D61A7F` | Primary actions (buttons, links, focus rings) on light backgrounds |
| `orchid-pink` | `#FF4FA3` | The same accent role as deep-orchid, but *only* on a dark (`midnight`) surface — too light to read on white |
| `violet` | `#7C3AED` | Secondary accent: trust badges, info banners, toggled/active states |
| `petal` | `#FFF1F7` | Light section backgrounds |
| `white` | `#FFFFFF` | Card/surface background, text on filled buttons |

New this pass — the brand guide never defined status colours, so every destructive action in `apps/admin` was styled in `deep-orchid` (the same colour as a normal primary button), which makes a delete button visually indistinguishable from a save button. Fixed by adding three genuine status roles, chosen to read as "system state" rather than "brand accent" so they're never confused with the five colours above:

| Token | Hex | Role |
| --- | --- | --- |
| `success` | `#047857` | Confirmation states (saved, order confirmed) |
| `warning` | `#F5C04A` | Caution states (background/accent only — too light for text; pair with `midnight` text, e.g. `bg-warning/15 text-midnight`). Same value as the brand kit's extended "Eid gold" swatch, reused for its role here, not its campaign meaning. |
| `danger` | `#DC2626` | Destructive actions and errors (delete, cancel, validation/error banners) |

Each has a `-foreground` pairing for text on a filled background: `success-foreground`/`danger-foreground` are `white`; `warning-foreground` is `midnight` (a light gold can't carry white text at an acceptable contrast).

Contrast checked against their most common pairing: `midnight` on `white`/`petal` (>15:1), `white` on `deep-orchid` (>5:1), `white` on `success`/`danger` (>5:1), `midnight` on `warning` (>8:1).

## Type

Four families, already loaded via `next/font` and exposed as `font-heading`/`font-editorial`/`font-body`/`font-bangla` — unchanged, just written down:
- **`font-heading`** (Jost): every heading, button label, nav link, form label (usually `uppercase tracking-wide text-xs` for labels, plain case for headings/buttons).
- **`font-editorial`** (Cormorant Garamond Italic): one or two words per page, max — a hero tagline or section lede. Never body copy, never a button.
- **`font-body`** (Inter): the default (`<body>`'s own font), every paragraph and data value.
- **`font-bangla`** (Hind Siliguri): any Bangla-language text block, alongside its English counterpart, never instead of it.

Type scale: Tailwind's default scale, used consistently already — `text-xs`/`text-sm` for labels and secondary text, `text-base` for body copy, `text-lg`–`text-2xl` for card/section headings, `text-3xl`–`text-4xl` for page titles, `text-5xl`+ reserved for the home page hero only.

## Spacing, radius, shadow
No custom scale — Tailwind's default spacing scale is sufficient and already used consistently. Radius and shadow follow one rule each, by component size:
- `rounded-md` — small controls (pills, badges, size/colour swatches).
- `rounded-lg` — inputs, buttons.
- `rounded-2xl` — cards and panels.
- `shadow-sm` — the only shadow used anywhere, on cards/panels. No heavier shadow — the brand is flat and minimal, not skeuomorphic.

## Dark mode
Not a toggleable feature. The brand guide reserves `midnight` backgrounds (with `orchid-pink` as their only accent) for specific sections by design — header, footer, hero banners — not a user preference. No `prefers-color-scheme`/`dark:` variant work is planned; `color-scheme: light` stays hardcoded in both apps' `globals.css`.

## Components
`apps/admin` already has a shared base-component file (`src/app/(dashboard)/_components/ui.tsx`): `Field`, `CheckboxField`, `SelectField`, `TextArea`, `PrimaryButton`/`GhostButton`/`DangerButton`, `ErrorBanner`/`InfoBanner`, `Panel`, `PageHeading`, `EmptyState`, `LoadingState`, `StatusPill`. This pass:
- Re-pointed `DangerButton` and `ErrorBanner` at the new `danger` token instead of `deep-orchid`, so a destructive action is never the same colour as a normal one.
- Added `SuccessBanner` alongside `ErrorBanner`/`InfoBanner`, using the new `success` token, for the same reason in the other direction (a save confirmation shouldn't look like an error).

`apps/web` had no equivalent shared file — every component hand-rolled its own button/card markup. Added `src/components/ui/` (`Button`, `Container`, `SectionHeading`) as the storefront's own small base set, same spirit as admin's `ui.tsx` but customer-facing: larger tap targets, no uppercase-label convention (that's an admin-form pattern, not a storefront one).

## Tokens live in one place
`packages/tokens/tailwind-preset.ts` is the only file that defines color/font values; both apps' `tailwind.config.ts` just `extend` it. Never hardcode a hex value or a raw Tailwind default-palette class (`gray-500`, `indigo-600`, `rounded-xl`) in either app.
