import { Money } from "../../shared/domain/money";

export interface ProductVariantProps {
  readonly id: string;
  readonly productId: string;
  readonly sku: string;
  readonly size: string;
  readonly colour: string;
  readonly pricePoisha: number;
  readonly compareAtPricePoisha: number | null;
  readonly active: boolean;
}

/** specs/catalog.md #2. The sellable unit — Inventory's variant_stock/stock_ledger key off this entity's id. */
export class ProductVariant {
  constructor(private readonly props: ProductVariantProps) {}

  get id(): string {
    return this.props.id;
  }

  get productId(): string {
    return this.props.productId;
  }

  get sku(): string {
    return this.props.sku;
  }

  get active(): boolean {
    return this.props.active;
  }

  get price(): Money {
    return Money.fromPoisha(this.props.pricePoisha);
  }

  get compareAtPrice(): Money | null {
    return this.props.compareAtPricePoisha === null ? null : Money.fromPoisha(this.props.compareAtPricePoisha);
  }

  withDeactivated(): ProductVariant {
    return new ProductVariant({ ...this.props, active: false });
  }

  toProps(): ProductVariantProps {
    return { ...this.props };
  }
}
