import { Inject, Injectable } from "@nestjs/common";
import type { OrderListFilter, OrderRepository } from "../domain/ports/order.repository";
import { ORDERING_TOKENS } from "../ordering.tokens";
import { toAdminOrderResponse, type AdminOrderResponse } from "./ordering-read-models";

export type ListOrdersForAdminInput = OrderListFilter;

/**
 * specs/order-management.md #1/#2 — GET /admin/orders. The confirmation
 * queue isn't a separate endpoint: it's this same list called with
 * `{ status: "pending_confirmation", sort: "oldest" }`.
 */
@Injectable()
export class ListOrdersForAdmin {
  constructor(@Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository) {}

  async execute(input: ListOrdersForAdminInput): Promise<readonly AdminOrderResponse[]> {
    const results = await this.orders.list(input);
    return results.map(toAdminOrderResponse);
  }
}
