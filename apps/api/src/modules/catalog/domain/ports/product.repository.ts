import type { Product } from "../product.entity";

export interface ProductListFilter {
  readonly categoryId?: string;
  readonly fit?: string;
  readonly colour?: string;
  readonly fabricComposition?: string;
  readonly minPricePoisha?: number;
  readonly maxPricePoisha?: number;
  /** specs/merchandising.md #1: the "Best sellers" storefront rail filters on this. */
  readonly featured?: boolean;
  readonly sort?: "newest" | "price_asc" | "price_desc";
  /** Admin listing sees every status; the public listing always passes "published". */
  readonly status?: "draft" | "published" | "scheduled";
}

export interface ProductRepository {
  findById(id: string): Promise<Product | null>;
  findBySlug(slug: string): Promise<Product | null>;
  /** For #9's immutable-slug check and #3's SKU-adjacent slug uniqueness. */
  existsWithSlug(slug: string, excludingId?: string): Promise<boolean>;
  list(filter: ProductListFilter): Promise<readonly Product[]>;
  listDueForScheduledPublish(now: Date): Promise<readonly Product[]>;
  save(product: Product): Promise<void>;
  create(product: Product): Promise<void>;
  countReferencingSizeChart(sizeChartId: string): Promise<number>;
}
