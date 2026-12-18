import type { AuditLogEntry, AuditLogRepository } from "../../../shared/domain/audit-log.entity";
import { Product, type ProductProps } from "../../domain/product.entity";
import type { ProductListFilter, ProductRepository } from "../../domain/ports/product.repository";
import { ProductVariant, type ProductVariantProps } from "../../domain/product-variant.entity";
import type { ProductVariantRepository } from "../../domain/ports/product-variant.repository";
import { ProductImage, type ProductImageProps } from "../../domain/product-image.entity";
import type { ProductImageRepository } from "../../domain/ports/product-image.repository";
import type { Category } from "../../domain/catalog.types";
import type { CategoryRepository } from "../../domain/ports/category.repository";
import { SizeChart } from "../../domain/size-chart.entity";
import type { SizeChartRepository } from "../../domain/ports/size-chart.repository";
import { BlockedBrandTerm, type BlockedBrandTermProps } from "../../domain/blocked-brand-term.entity";
import type { BlockedBrandTermRepository } from "../../domain/ports/blocked-brand-term.repository";
import type { BrandNameCheckResult, BrandNameGuard } from "../../domain/ports/brand-name-guard";
import type { MediaStorage, StoredMedia, UploadedMedia } from "../../domain/ports/media-storage";
import type { VariantStockReader } from "../../domain/ports/variant-stock-reader";

/** In-memory fakes for every Catalog port — same pattern as Identity's. */

export class FakeProductRepository implements ProductRepository {
  private readonly byId = new Map<string, Product>();

  seed(product: Product): void {
    this.byId.set(product.id, product);
  }

  async findById(id: string): Promise<Product | null> {
    return this.byId.get(id) ?? null;
  }

  async findBySlug(slug: string): Promise<Product | null> {
    for (const product of this.byId.values()) {
      if (product.slug === slug) return product;
    }
    return null;
  }

  async existsWithSlug(slug: string, excludingId?: string): Promise<boolean> {
    for (const product of this.byId.values()) {
      if (product.slug === slug && product.id !== excludingId) return true;
    }
    return false;
  }

  async list(filter: ProductListFilter): Promise<readonly Product[]> {
    return [...this.byId.values()].filter(
      (p) =>
        (!filter.status || p.status === filter.status) &&
        (filter.featured === undefined || p.featured === filter.featured)
    );
  }

  async listDueForScheduledPublish(now: Date): Promise<readonly Product[]> {
    return [...this.byId.values()].filter(
      (p) => p.status === "scheduled" && p.scheduledPublishAt !== null && p.scheduledPublishAt <= now
    );
  }

  async save(product: Product): Promise<void> {
    this.byId.set(product.id, product);
  }

  async create(product: Product): Promise<void> {
    this.byId.set(product.id, product);
  }

  async countReferencingSizeChart(sizeChartId: string): Promise<number> {
    return [...this.byId.values()].filter((p) => p.sizeChartId === sizeChartId).length;
  }
}

export class FakeProductVariantRepository implements ProductVariantRepository {
  private readonly byId = new Map<string, ProductVariant>();

  seed(variant: ProductVariant): void {
    this.byId.set(variant.id, variant);
  }

  async findById(id: string): Promise<ProductVariant | null> {
    return this.byId.get(id) ?? null;
  }

  async findBySku(sku: string): Promise<ProductVariant | null> {
    for (const variant of this.byId.values()) {
      if (variant.toProps().sku === sku) return variant;
    }
    return null;
  }

  async listByProductId(productId: string): Promise<readonly ProductVariant[]> {
    return [...this.byId.values()].filter((v) => v.productId === productId);
  }

  async save(variant: ProductVariant): Promise<void> {
    this.byId.set(variant.id, variant);
  }

  async create(variant: ProductVariant): Promise<void> {
    this.byId.set(variant.id, variant);
  }
}

export class FakeProductImageRepository implements ProductImageRepository {
  private readonly byId = new Map<string, ProductImage>();

  seed(image: ProductImage): void {
    this.byId.set(image.id, image);
  }

  async listByProductId(productId: string): Promise<readonly ProductImage[]> {
    return [...this.byId.values()].filter((i) => i.productId === productId).sort((a, b) => a.position - b.position);
  }

  async create(image: ProductImage): Promise<void> {
    this.byId.set(image.id, image);
  }

  async save(image: ProductImage): Promise<void> {
    this.byId.set(image.id, image);
  }

  async delete(id: string): Promise<void> {
    this.byId.delete(id);
  }
}

export class FakeCategoryRepository implements CategoryRepository {
  constructor(private readonly categories: Category[] = []) {}

  async findAll(): Promise<readonly Category[]> {
    return this.categories;
  }

  async findById(id: string): Promise<Category | null> {
    return this.categories.find((c) => c.id === id) ?? null;
  }
}

export class FakeSizeChartRepository implements SizeChartRepository {
  private readonly byId = new Map<string, SizeChart>();

  seed(chart: SizeChart): void {
    this.byId.set(chart.id, chart);
  }

  async findById(id: string): Promise<SizeChart | null> {
    return this.byId.get(id) ?? null;
  }

  async create(chart: SizeChart): Promise<void> {
    this.byId.set(chart.id, chart);
  }

  async save(chart: SizeChart): Promise<void> {
    this.byId.set(chart.id, chart);
  }

  async delete(id: string): Promise<void> {
    this.byId.delete(id);
  }
}

export class FakeBlockedBrandTermRepository implements BlockedBrandTermRepository {
  private readonly byId = new Map<string, BlockedBrandTerm>();

  seed(term: BlockedBrandTerm): void {
    this.byId.set(term.id, term);
  }

  async findAll(): Promise<readonly BlockedBrandTerm[]> {
    return [...this.byId.values()];
  }

  async create(term: BlockedBrandTerm): Promise<void> {
    this.byId.set(term.id, term);
  }

  async delete(id: string): Promise<void> {
    this.byId.delete(id);
  }
}

/** Case-insensitive substring match, same rule as the real DbBrandNameGuard. */
export class FakeBrandNameGuard implements BrandNameGuard {
  constructor(private readonly blockedTerms: readonly string[] = []) {}

  async check(texts: readonly string[]): Promise<BrandNameCheckResult> {
    const haystacks = texts.map((t) => t.toLowerCase());
    for (const term of this.blockedTerms) {
      if (haystacks.some((text) => text.includes(term.toLowerCase()))) {
        return { blocked: true, matchedTerm: term };
      }
    }
    return { blocked: false };
  }
}

export class FakeMediaStorage implements MediaStorage {
  readonly uploaded: UploadedMedia[] = [];

  async upload(media: UploadedMedia): Promise<StoredMedia> {
    this.uploaded.push(media);
    return { url: `fake://${media.filename}` };
  }
}

/** Defaults to "unknown" (null) everywhere; override per test via set()/setReserved(). */
export class FakeVariantStockReader implements VariantStockReader {
  constructor(private readonly available = new Map<string, number | null>()) {}
  private readonly reserved = new Map<string, number | null>();

  set(variantId: string, value: number | null): void {
    this.available.set(variantId, value);
  }

  setReserved(variantId: string, value: number | null): void {
    this.reserved.set(variantId, value);
  }

  async getAvailable(variantId: string): Promise<number | null> {
    return this.available.get(variantId) ?? null;
  }

  async getAvailableBulk(variantIds: readonly string[]): Promise<ReadonlyMap<string, number | null>> {
    return new Map(variantIds.map((id) => [id, this.available.get(id) ?? null]));
  }

  async getReserved(variantId: string): Promise<number | null> {
    return this.reserved.get(variantId) ?? null;
  }
}

export class FakeAuditLogRepository implements AuditLogRepository {
  readonly entries: AuditLogEntry[] = [];

  async record(entry: AuditLogEntry): Promise<void> {
    this.entries.push(entry);
  }
}

export function buildProduct(overrides: Partial<ProductProps> & { id: string }): Product {
  const now = new Date("2026-01-01T00:00:00Z");
  const defaults: ProductProps = {
    id: overrides.id,
    slug: `product-${overrides.id}`,
    categoryId: "category-1",
    titleBn: "শিরোনাম",
    titleEn: "Title",
    descriptionBn: "বিবরণ",
    descriptionEn: "Description",
    fit: null,
    fabricComposition: null,
    fabricWeightGsm: null,
    shippingWeightGrams: null,
    careNotesBn: null,
    careNotesEn: null,
    qcDate: null,
    qcStitchingNotes: null,
    sizeChartId: null,
    status: "draft",
    scheduledPublishAt: null,
    featured: false,
    publishedAt: null,
    metaTitleBn: null,
    metaTitleEn: null,
    metaDescriptionBn: null,
    metaDescriptionEn: null,
    createdAt: now,
    updatedAt: now,
  };
  return new Product({ ...defaults, ...overrides });
}

export function buildVariant(overrides: Partial<ProductVariantProps> & { id: string; productId: string }): ProductVariant {
  const defaults: ProductVariantProps = {
    id: overrides.id,
    productId: overrides.productId,
    sku: `SKU-${overrides.id}`,
    size: "M",
    colour: "Black",
    pricePoisha: 150000,
    compareAtPricePoisha: null,
    active: true,
  };
  return new ProductVariant({ ...defaults, ...overrides });
}

export function buildImage(overrides: Partial<ProductImageProps> & { id: string; productId: string }): ProductImage {
  const defaults: ProductImageProps = {
    id: overrides.id,
    productId: overrides.productId,
    url: `https://example.test/${overrides.id}.jpg`,
    altTextBn: "ছবি",
    altTextEn: "Photo",
    position: 0,
    isVideo: false,
  };
  return new ProductImage({ ...defaults, ...overrides });
}

export function buildBlockedBrandTerm(
  overrides: Partial<BlockedBrandTermProps> & { id: string }
): BlockedBrandTerm {
  const defaults: BlockedBrandTermProps = {
    id: overrides.id,
    term: "Zara",
    addedBy: "staff-1",
    createdAt: new Date("2026-01-01T00:00:00Z"),
  };
  return new BlockedBrandTerm({ ...defaults, ...overrides });
}
