// Storefront themes the owner can pick (docs/ui-improvement-plan.md decision
// 6). Must match STOREFRONT_THEMES in packages/tokens/themes.ts and the CHECK
// constraint in migration 1765900000035.
export const STOREFRONT_THEME_KEYS = ["queens-classic", "clean-neutral", "eid-festive"] as const;

export type StorefrontThemeKey = (typeof STOREFRONT_THEME_KEYS)[number];

export const DEFAULT_STOREFRONT_THEME: StorefrontThemeKey = "queens-classic";
