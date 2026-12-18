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
