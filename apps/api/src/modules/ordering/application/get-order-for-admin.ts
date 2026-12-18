import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import type { OrderRepository } from "../domain/ports/order.repository";
import { ORDERING_TOKENS } from "../ordering.tokens";
import { toAdminOrderResponse, type AdminOrderResponse } from "./ordering-read-models";

/** specs/order-management.md #3 — GET /admin/orders/:id. */
@Injectable()
export class GetOrderForAdmin {
  constructor(@Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository) {}

  async execute(orderId: string): Promise<AdminOrderResponse> {
    const found = await this.orders.findById(orderId);
    if (!found) {
      throw new NotFoundDomainError("Order not found.");
    }
    return toAdminOrderResponse(found);
  }
}
