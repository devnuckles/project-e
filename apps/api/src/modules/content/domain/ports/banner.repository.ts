import type { Banner } from "../banner.entity";

export interface BannerRepository {
  findById(id: string): Promise<Banner | null>;
  /** Every banner, any schedule state, ordered by sort_order (admin list — specs/merchandising.md #9). */
  listAll(): Promise<readonly Banner[]>;
  /** specs/merchandising.md #7: the live-window filter, evaluated server-side at read time. */
  listActive(now: Date): Promise<readonly Banner[]>;
  create(banner: Banner): Promise<void>;
  save(banner: Banner): Promise<void>;
  delete(id: string): Promise<void>;
  /** specs/merchandising.md #9: bulk sort_order update for drag-and-drop reorder. */
  reorder(orderedBannerIds: readonly string[]): Promise<void>;
}
