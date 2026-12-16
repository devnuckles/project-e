export interface ProductImageProps {
  readonly id: string;
  readonly productId: string;
  readonly url: string;
  readonly altTextBn: string | null;
  readonly altTextEn: string | null;
  readonly position: number;
  readonly isVideo: boolean;
}

/** specs/catalog.md #6. */
export class ProductImage {
  constructor(private readonly props: ProductImageProps) {}

  get id(): string {
    return this.props.id;
  }

  get productId(): string {
    return this.props.productId;
  }

  get position(): number {
    return this.props.position;
  }

  toProps(): ProductImageProps {
    return { ...this.props };
  }
}
