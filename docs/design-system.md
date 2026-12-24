# Queen's Export: design system

One token system shared by `apps/web` and `apps/admin` through `packages/tokens`. Mood: clean, youthful, trustworthy, a smart casual store. The brand pink is an accent for primary actions, not a background everywhere.

## Semantic theme tokens
Markup only uses role names, never brand names, hex values or the default Tailwind palette.

| Token | Use |
| --- | --- |
| `background` / `foreground` | Page background and body text |
| `card` / `card-foreground` | Panels, cards, table surfaces |
| `muted` / `muted-foreground` | Quiet fills; secondary text (keeps 4.5:1 contrast, so don't fade it further with `/40`–`/60`) |
| `border`, `input`, `ring` | Hairlines, input borders, focus rings |
| `primary` / `primary-hover` / `primary-foreground` | The main action on a screen (one per view) |
| `secondary`, `accent` (+ `-foreground`) | Secondary buttons, soft highlights |
| `inverse` / `inverse-foreground` | Dark bands (footer, announcement bar) |
| `destructive`, `success`, `warning` (+ `-foreground`) | System state only, never decoration |

How it works: `packages/tokens/themes.ts` holds each theme's hex values. The preset's plugin writes them as CSS variables (`--primary: 214 26 127`), and Tailwind maps each colour to `rgb(var(--primary) / <alpha-value>)`, so opacity modifiers still work.

## Themes
- `:root` is `queens-classic`. `<html data-theme="…">` switches the theme.
- Storefront themes: `queens-classic`, `clean-neutral`, `eid-festive`. The Owner or Manager picks one in admin **Settings → Storefront theme**. It's stored in `store_settings.storefront_theme`, and the storefront reads it server-side with a 60-second cache, falling back to `queens-classic` if the read fails.
- Admin has one fixed neutral theme, `admin`: zinc-like greys with pink only on primary buttons.
- To add a theme, add it to `themes.ts`, the API's `STOREFRONT_THEME_KEYS` registry, and the DB CHECK constraint (migration).
- Legacy brand aliases (`midnight`, `deep-orchid`, `petal`, …) remain in the preset only until the storefront rebuild moves off them. Don't use them in new code.

## Type
Loaded with `next/font/google` (self-hosted at build time, no layout shift):
- **Plus Jakarta Sans** (`font-heading`): headings, buttons, nav.
- **Inter** (`font-sans`, the body default): paragraphs, data, tables. Use `tabular-nums` for money and counts.
- **Hind Siliguri** (`font-bangla`; also the fallback in every stack): Bangla text. Not preloaded.

Scale: Tailwind defaults. `text-xs`/`text-sm` for labels and meta, `text-base` for body, `text-lg`–`text-2xl` for section and card titles, `text-3xl`+ for page titles and the hero.

## Spacing, radius, shadow
Tailwind's default spacing. Radius: `rounded-md` for small controls, `rounded-lg` for inputs and buttons, `rounded-xl`/`rounded-2xl` for cards. Prefer a surface change over a border; at most `shadow-sm`.

## Motion
- Hover and press: 150ms. Enter: 200–250ms ease-out. Exit: 150ms.
- Animate `transform` and `opacity` only.
- Admin: a `template.tsx` fade/rise on route change, `loading.tsx` skeletons, drawer and dialog slide/fade, chart draw-in (`qe-draw`, `qe-grow`, `qe-rise`, `qe-fade` keyframes in `globals.css`). No count-up numbers.
- Everything is off under `prefers-reduced-motion`.

## Admin rules
- Neutral base. Active nav items use a neutral fill, not pink.
- Grouped sidebar (Overview, Sales, Catalog, Storefront, Settings); a drawer below `lg`.
- KPI tiles with a period comparison; one page-level error, not one per widget; skeletons while loading; an empty state that says what goes there.
- Tables: hairline rows, right-aligned numbers, status as a badge. Filters sit behind a Filter button and show as chips, kept in the URL.
- Charts are hand-rolled SVG with no chart library. Each chart has a hidden data table for screen readers.
- No horizontal page scroll at 375px.
- Shared parts are in `apps/admin/src/app/(dashboard)/_components/` (`ui.tsx`, `app-shell.tsx`, `charts.tsx`, `route-skeletons.tsx`, `confirm-dialog.tsx`, `nav-config.ts`).

## Storefront
Base parts are in `apps/web/src/components/ui/` (`Button`, `Container`, `Carousel` on Embla, with autoplay that pauses on hover and focus and turns off under reduced motion). The storefront visual redesign is pending the owner's Claude Design file.

## Rules
`packages/tokens` is the only place colour and font values live. Never hardcode hex or `gray-500`/`indigo-600`-style classes in either app. Never redraw the logo; use `brand/brand-kit/`.
