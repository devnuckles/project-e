import { Inject, Injectable } from "@nestjs/common";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import type { OrderRepository, OrderWithItems } from "../domain/ports/order.repository";
import { OrderNotFoundError, RateLimitedError } from "../domain/ordering.errors";
import { normalizeBangladeshiPhone } from "../domain/phone";
import { ORDERING_TOKENS } from "../ordering.tokens";
import type { OrderingConfig } from "./ordering-config";

export interface GetOrderForTrackingInput {
  readonly orderNumber: string;
  readonly phone: string;
  readonly ip: string;
  readonly now: Date;
}

/**
 * specs/checkout.md "Data and API": `GET /orders/:order_number?phone=` —
 * confirmation/tracking lookup, "phone must match (ownership check)".
 * Deliberately throws the exact same `OrderNotFoundError` whether the order
 * number doesn't exist at all or it exists but belongs to a different
 * phone — never lets a caller distinguish "wrong number" from "not yours"
 * (same no-enumeration discipline as Identity's login/OTP flows and this
 * spec's own blocklist-check note: "the client never learns whether a
 * phone number is blocked").
 */
@Injectable()
export class GetOrderForTracking {
  constructor(
    @Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(ORDERING_TOKENS.Config) private readonly config: OrderingConfig
  ) {}

  async execute(input: GetOrderForTrackingInput): Promise<OrderWithItems> {
    const allowed = await this.rateLimiter.consume(
      `order-tracking:ip:${input.ip}`,
      this.config.trackingRateLimit.perIp,
      input.now
    );
    if (!allowed) throw new RateLimitedError();

    const normalizedPhone = normalizeBangladeshiPhone(input.phone);
    const found = await this.orders.findByOrderNumber(input.orderNumber);
    if (!found || found.order.customerPhone !== normalizedPhone) {
      throw new OrderNotFoundError();
    }
    return found;
  }
}
