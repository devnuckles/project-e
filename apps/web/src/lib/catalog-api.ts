import { apiFetch } from "./api-client";

/**
 * Public, unauthenticated storefront catalog client — GET /catalog/*
 * (apps/api/src/modules/catalog/interface/catalog.controller.ts). Types here
 * mirror that module's read models exactly (ProductProps,
 * ProductVariantProps, ProductImageProps, SizeChartProps, VariantWithStock,
 * ProductWithVariantsAndImages in catalog-read-models.ts and the entity
 * files), with Date fields narrowed to `string` since they travel as JSON,
 * not reconstructed on the client. Keep in sync if those shapes change.
 */

export type VariantStockStatus = "in_stock" | "sold_out" | "unknown";

export interface Category {
  readonly id: string;
  readonly slug: string;
  readonly nameBn: string;
  readonly nameEn: string;
}

export interface ProductVariant {
  readonly id: string;
  readonly productId: string;
  readonly sku: string;
  readonly size: string;
  readonly colour: string;
  readonly pricePoisha: number;
  readonly compareAtPricePoisha: number | null;
  readonly active: boolean;
  /**
   * specs/catalog.md #10/#11, catalog-read-models.ts `toStockStatus`: a
   * live join against Inventory with no numeric count exposed — "unknown"
   * (today, always, since Inventory itself isn't built) fails open rather
   * than reading as sold out. There is no "low stock" tier in this contract.
   */
  readonly stockStatus: VariantStockStatus;
}

export interface ProductImageDto {
  readonly id: string;
  readonly productId: string;
  readonly url: string;
  readonly altTextBn: string | null;
  readonly altTextEn: string | null;
  readonly position: number;
  readonly isVideo: boolean;
}

export interface ProductSummary {
  readonly id: string;
  readonly slug: string;
  readonly categoryId: string;
  readonly titleBn: string | null;
  readonly titleEn: string | null;
  readonly descriptionBn: string | null;
  readonly descriptionEn: string | null;
  readonly fit: string | null;
  readonly fabricComposition: string | null;
  readonly fabricWeightGsm: number | null;
  readonly careNotesBn: string | null;
  readonly careNotesEn: string | null;
  readonly qcDate: string | null;
  readonly qcStitchingNotes: string | null;
  readonly sizeChartId: string | null;
  readonly status: "draft" | "published" | "scheduled";
  readonly scheduledPublishAt: string | null;
  /** specs/merchandising.md #1: admin-curated bestseller flag — the "Bestseller" badge. */
  readonly featured: boolean;
  /** specs/merchandising.md #3: set once on first publish — the "New" badge window. */
  readonly publishedAt: string | null;
  readonly metaTitleBn: string | null;
  readonly metaTitleEn: string | null;
  readonly metaDescriptionBn: string | null;
  readonly metaDescriptionEn: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProductListing {
  readonly product: ProductSummary;
  readonly variants: readonly ProductVariant[];
  readonly images: readonly ProductImageDto[];
}

export interface SizeMeasurementRow {
  readonly size: string;
  readonly waistCm: number;
  readonly hipCm: number;
  readonly riseCm: number;
  readonly inseamCm: number;
  readonly thighCm: number;
  readonly lengthCm: number;
}

export interface SizeChart {
  readonly id: string;
  readonly name: string;
  readonly measurements: readonly SizeMeasurementRow[];
  readonly modelHeightCm: number;
  readonly modelSizeWorn: string;
}

export interface ProductDetail extends ProductListing {
  readonly sizeChart: SizeChart | null;
}

/**
 * `categoryId` is deliberately not a filter here — see
 * apps/web/src/app/products/page.tsx for why category filtering happens
 * after this fetch rather than being passed through as a query param.
 */
export interface ProductListFilters {
  readonly fit?: string;
  readonly colour?: string;
  readonly fabricComposition?: string;
  readonly size?: string;
  readonly minPricePoisha?: number;
  readonly maxPricePoisha?: number;
  readonly sort?: "newest" | "price_asc" | "price_desc";
  readonly inStockOnly?: boolean;
  /** specs/merchandising.md #1: the home page's "Best sellers" rail. */
  readonly featured?: boolean;
}

export async function fetchCategories(): Promise<readonly Category[]> {
  return apiFetch<readonly Category[]>("/catalog/categories");
}

export async function fetchProducts(filters: ProductListFilters = {}): Promise<readonly ProductListing[]> {
  const params = new URLSearchParams();
  if (filters.fit) params.set("fit", filters.fit);
  if (filters.colour) params.set("colour", filters.colour);
  if (filters.fabricComposition) params.set("fabricComposition", filters.fabricComposition);
  if (filters.size) params.set("size", filters.size);
  if (filters.minPricePoisha !== undefined) params.set("minPricePoisha", String(filters.minPricePoisha));
  if (filters.maxPricePoisha !== undefined) params.set("maxPricePoisha", String(filters.maxPricePoisha));
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.inStockOnly) params.set("inStockOnly", "true");
  if (filters.featured) params.set("featured", "true");

  const qs = params.toString();
  return apiFetch<readonly ProductListing[]>(`/catalog/products${qs ? `?${qs}` : ""}`);
}

export async function fetchProductBySlug(slug: string): Promise<ProductDetail> {
  return apiFetch<ProductDetail>(`/catalog/products/${encodeURIComponent(slug)}`);
}
