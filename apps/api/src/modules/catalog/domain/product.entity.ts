import type { ProductStatus } from "./catalog.types";

export interface ProductProps {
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
  /** specs/checkout.md #5a/"Data and API": nullable, falls back to the Courier module's configured default item weight when null (see ordering/application/calculate-delivery-charge.ts). */
  readonly shippingWeightGrams: number | null;
  readonly careNotesBn: string | null;
  readonly careNotesEn: string | null;
  readonly qcDate: Date | null;
  readonly qcStitchingNotes: string | null;
  readonly sizeChartId: string | null;
  readonly status: ProductStatus;
  readonly scheduledPublishAt: Date | null;
  /** specs/merchandising.md #1: admin-curated bestseller flag, never computed. */
  readonly featured: boolean;
  /** specs/merchandising.md #3: set once on first publish; backs the "New" badge window. */
  readonly publishedAt: Date | null;
  readonly metaTitleBn: string | null;
  readonly metaTitleEn: string | null;
  readonly metaDescriptionBn: string | null;
  readonly metaDescriptionEn: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Aggregate root for one product (specs/catalog.md). Variants and images are
 * separate aggregates (their own repositories) — Product only knows its own
 * fields plus the status/slug rules that are genuinely about the product
 * itself (#3's full publish-readiness check needs variants/images too, so
 * that check lives in the PublishProduct use case, not here).
 */
export class Product {
  constructor(private props: ProductProps) {}

  get id(): string {
    return this.props.id;
  }

  get slug(): string {
    return this.props.slug;
  }

  get categoryId(): string {
    return this.props.categoryId;
  }

  get sizeChartId(): string | null {
    return this.props.sizeChartId;
  }

  get shippingWeightGrams(): number | null {
    return this.props.shippingWeightGrams;
  }

  get status(): ProductStatus {
    return this.props.status;
  }

  get scheduledPublishAt(): Date | null {
    return this.props.scheduledPublishAt;
  }

  isPublished(): boolean {
    return this.props.status === "published";
  }

  get featured(): boolean {
    return this.props.featured;
  }

  /** specs/catalog.md #1: both languages are required content fields. */
  hasBilingualTitleAndDescription(): boolean {
    return Boolean(
      this.props.titleBn && this.props.titleEn && this.props.descriptionBn && this.props.descriptionEn
    );
  }

  /** specs/merchandising.md #3: `publishedAt` is set only the first time — a later re-publish never resets it. */
  withPublished(): Product {
    return new Product({
      ...this.props,
      status: "published",
      scheduledPublishAt: null,
      publishedAt: this.props.publishedAt ?? new Date(),
    });
  }

  withUnpublished(): Product {
    return new Product({ ...this.props, status: "draft" });
  }

  /** specs/catalog.md #4: a failed scheduled publish drops back to draft, not a retry loop. */
  withScheduledPublishFailed(): Product {
    return new Product({ ...this.props, status: "draft", scheduledPublishAt: null });
  }

  withUpdated(patch: Partial<Omit<ProductProps, "id" | "createdAt">>): Product {
    return new Product({ ...this.props, ...patch, updatedAt: new Date() });
  }

  toProps(): ProductProps {
    return { ...this.props };
  }
}
