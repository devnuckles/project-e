import { API_BASE_URL } from "./api-client";

// docs/ui-improvement-plan.md decision 6. Must match STOREFRONT_THEMES in
// packages/tokens/themes.ts (the CSS) and apps/api's storefront-theme registry.
export const STOREFRONT_THEME_KEYS = ["queens-classic", "clean-neutral", "eid-festive"] as const;
export type StorefrontThemeKey = (typeof STOREFRONT_THEME_KEYS)[number];
export const DEFAULT_STOREFRONT_THEME: StorefrontThemeKey = "queens-classic";

function isStorefrontThemeKey(value: unknown): value is StorefrontThemeKey {
  return typeof value === "string" && (STOREFRONT_THEME_KEYS as readonly string[]).includes(value);
}

/**
 * Server-side only: the owner's chosen theme for `<html data-theme>`. Cached
 * for 60s so a change in admin shows up within a minute without making every
 * page dynamic. Fails open to the default — a theme lookup must never break
 * the storefront.
 */
export async function getStorefrontTheme(): Promise<StorefrontThemeKey> {
  try {
    const response = await fetch(`${API_BASE_URL}/store-settings/public`, { next: { revalidate: 60 } });
    if (!response.ok) return DEFAULT_STOREFRONT_THEME;
    const data = (await response.json()) as { storefrontTheme?: unknown };
    return isStorefrontThemeKey(data.storefrontTheme) ? data.storefrontTheme : DEFAULT_STOREFRONT_THEME;
  } catch {
    return DEFAULT_STOREFRONT_THEME;
  }
}
