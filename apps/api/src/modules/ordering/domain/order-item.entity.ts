export interface OrderItemProps {
  readonly id: string;
  readonly orderId: string;
  readonly variantId: string;
  readonly sku: string;
  readonly size: string;
  readonly quantity: number;
  readonly unitPricePoisha: number;
  readonly lineTotalPoisha: number;
}

/** One order line, sku/size/price copied at creation time — see the order_items migration's docblock for why this is never a live join. */
export class OrderItem {
  constructor(private readonly props: OrderItemProps) {}

  get variantId(): string {
    return this.props.variantId;
  }

  get quantity(): number {
    return this.props.quantity;
  }

  toProps(): OrderItemProps {
    return { ...this.props };
  }
}
