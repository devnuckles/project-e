import type { AuditLogEntry, AuditLogRepository } from "../../../shared/domain/audit-log.entity";
import { Banner, type BannerProps } from "../../domain/banner.entity";
import type { BannerRepository } from "../../domain/ports/banner.repository";
import type { HomeLayoutProps, HomeLayoutSection } from "../../domain/home-layout.entity";
import type { HomeLayoutRepository } from "../../domain/ports/home-layout.repository";

/** In-memory fake — same pattern as Catalog's testing/fakes.ts. */
export class FakeBannerRepository implements BannerRepository {
  private readonly byId = new Map<string, Banner>();

  seed(banner: Banner): void {
    this.byId.set(banner.id, banner);
  }

  async findById(id: string): Promise<Banner | null> {
    return this.byId.get(id) ?? null;
  }

  async listAll(): Promise<readonly Banner[]> {
    return [...this.byId.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async listActive(now: Date): Promise<readonly Banner[]> {
    return [...this.byId.values()].filter((b) => b.isLiveAt(now)).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async create(banner: Banner): Promise<void> {
    this.byId.set(banner.id, banner);
  }

  async save(banner: Banner): Promise<void> {
    this.byId.set(banner.id, banner);
  }

  async delete(id: string): Promise<void> {
    this.byId.delete(id);
  }

  async reorder(orderedBannerIds: readonly string[]): Promise<void> {
    orderedBannerIds.forEach((id, index) => {
      const banner = this.byId.get(id);
      if (banner) {
        this.byId.set(id, banner.withUpdated({ sortOrder: index }));
      }
    });
  }
}

export class FakeAuditLogRepository implements AuditLogRepository {
  readonly entries: AuditLogEntry[] = [];

  async record(entry: AuditLogEntry): Promise<void> {
    this.entries.push(entry);
  }
}

export class FakeHomeLayoutRepository implements HomeLayoutRepository {
  private row: HomeLayoutProps | null = null;

  async get(): Promise<HomeLayoutProps | null> {
    return this.row;
  }

  async replace(sections: readonly HomeLayoutSection[], updatedBy: string | null): Promise<HomeLayoutProps> {
    this.row = { sections, updatedAt: new Date("2026-01-01T00:00:00Z"), updatedBy };
    return this.row;
  }
}

export function buildBanner(overrides: Partial<BannerProps> & { id: string }): Banner {
  const now = new Date("2026-01-01T00:00:00Z");
  const defaults: BannerProps = {
    id: overrides.id,
    mediaUrl: "https://example.test/banner.jpg",
    altText: "Banner",
    headline: "Headline",
    linkTarget: "/products",
    startsAt: null,
    endsAt: null,
    active: true,
    sortOrder: 0,
    createdAt: now,
    updatedAt: now,
  };
  return new Banner({ ...defaults, ...overrides });
}
