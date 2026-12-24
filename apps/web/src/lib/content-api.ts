import { apiFetch } from "./api-client";

/**
 * Public, unauthenticated banner client — GET /content/banners/active
 * (apps/api/src/modules/content/interface/content.controller.ts).
 * specs/merchandising.md #7: already filtered server-side to currently-live
 * banners, in sort_order — the home page just renders what this returns.
 */
export interface Banner {
  readonly id: string;
  readonly mediaUrl: string;
  readonly altText: string | null;
  readonly headline: string;
  readonly linkTarget: string;
  readonly startsAt: string | null;
  readonly endsAt: string | null;
  readonly active: boolean;
  readonly sortOrder: number;
}

export async function fetchActiveBanners(): Promise<readonly Banner[]> {
  return apiFetch<readonly Banner[]>("/content/banners/active");
}

/**
 * Public, unauthenticated home-layout client — GET /content/home-layout
 * (apps/api/src/modules/content/interface/content.controller.ts).
 * specs/home-layout.md #5-#6: an ordered array of every registry section
 * key with its enabled state — home/page.tsx maps and filters this directly
 * onto its five existing components, in this order.
 */
export interface HomeLayoutSection {
  readonly key: string;
  readonly enabled: boolean;
}

interface HomeLayout {
  readonly sections: readonly HomeLayoutSection[];
  readonly updatedAt: string | null;
  readonly updatedBy: string | null;
}

/**
 * specs/home-layout.md #5: the exact fallback a fetch failure resolves to —
 * mirrors apps/api's HOME_SECTION_REGISTRY default (registry order, all
 * enabled) so a down/unreachable API still renders today's full home page.
 */
export const DEFAULT_HOME_LAYOUT_SECTIONS: readonly HomeLayoutSection[] = [
  { key: "hero", enabled: true },
  { key: "trust_strip", enabled: true },
  { key: "categories", enabled: true },
  { key: "new_arrivals", enabled: true },
  { key: "best_sellers", enabled: true },
];

export async function fetchHomeLayout(): Promise<readonly HomeLayoutSection[]> {
  const layout = await apiFetch<HomeLayout>("/content/home-layout");
  return layout.sections;
}
