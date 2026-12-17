import { Inject, Injectable } from "@nestjs/common";
import type { OrderRepository } from "../domain/ports/order.repository";
import type { PaymentGateway, PaymentSession } from "../domain/ports/payment-gateway";
import { OrderNotFoundError, OrderNotPayableError } from "../domain/ordering.errors";
import { normalizeBangladeshiPhone } from "../domain/phone";
import { ORDERING_TOKENS } from "../ordering.tokens";

export interface InitPaymentSessionInput {
  readonly orderNumber: string;
  readonly phone: string;
}

/**
 * specs/checkout.md "Data and API": `POST /payments/sslcommerz/init` —
 * "start a payment session for a pending order (online or advance-COD)."
 * Per this task's own endpoint description, init operates on an
 * **already-created, still-pending** order — see place-order.ts's docblock
 * section on the advance-payment sequencing judgment call for why orders
 * are always created immediately (payment_status unpaid) rather than only
 * after an advance payment succeeds, and why that's the reading consistent
 * with this endpoint's own contract.
 *
 * Ownership check mirrors `GetOrderForTracking`: phone must match, and
 * "not found" and "wrong phone" are indistinguishable to the caller.
 */
@Injectable()
export class InitPaymentSession {
  constructor(
    @Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository,
    @Inject(ORDERING_TOKENS.PaymentGateway) private readonly paymentGateway: PaymentGateway
  ) {}

  async execute(input: InitPaymentSessionInput): Promise<PaymentSession> {
    const normalizedPhone = normalizeBangladeshiPhone(input.phone);
    const found = await this.orders.findByOrderNumber(input.orderNumber);
    if (!found || found.order.customerPhone !== normalizedPhone) {
      throw new OrderNotFoundError();
    }

    const { order } = found;
    if (order.paymentMethod === "cod") {
      throw new OrderNotPayableError("this order is cash-on-delivery and does not take an online payment");
    }
    if (order.status !== "pending_confirmation") {
      throw new OrderNotPayableError(`order status is "${order.status}"`);
    }
    if (order.paymentStatus !== "unpaid") {
      throw new OrderNotPayableError(`payment status is already "${order.paymentStatus}"`);
    }

    const session = await this.paymentGateway.initSession({
      orderId: order.id,
      orderNumber: order.orderNumber,
      amountPoisha: order.payableAmountForGateway.toPoisha(),
      customerPhone: order.customerPhone,
    });

    await this.orders.setPaymentSessionKey(order.id, session.sessionKey);
    return session;
  }
}
