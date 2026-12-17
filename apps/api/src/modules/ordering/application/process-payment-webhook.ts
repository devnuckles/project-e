import { Inject, Injectable, Logger } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import type { OrderRepository } from "../domain/ports/order.repository";
import type { PaymentGateway } from "../domain/ports/payment-gateway";
import { ORDERING_TOKENS } from "../ordering.tokens";

export interface ProcessPaymentWebhookInput {
  readonly sessionKey: string;
}

export type ProcessPaymentWebhookOutcome = "paid" | "advance_paid" | "rejected" | "ignored";

export interface ProcessPaymentWebhookResult {
  readonly outcome: ProcessPaymentWebhookOutcome;
}

/**
 * specs/checkout.md #11/#28, Edge cases, Security notes — the internal use
 * case behind `POST /payments/sslcommerz/ipn`.
 *
 * The security mechanism here is **not** "check the inbound payload's
 * signature" (there's no real SSLCommerz integration to sign anything yet —
 * see `UnverifiedPaymentGateway`'s docblock) — it's that this method never
 * trusts a single field of whatever the webhook body claims. It:
 *   1. resolves the order by `sessionKey` (a value *we* generated and
 *      handed to the gateway in `InitPaymentSession`, never something the
 *      inbound request gets to pick), not by any order id/amount the
 *      payload asserts;
 *   2. calls `PaymentGateway.verifyTransaction` — the server-to-server
 *      validation-API call — to get the gateway's own authoritative
 *      verdict, again keyed by `sessionKey` + our own `orderId`;
 *   3. even when the gateway reports "verified", re-compares the amount it
 *      reports against the order's own expected amount before trusting it
 *      (defense in depth per checkout.md's Security notes: "check order id,
 *      amount and currency match").
 * `payment_status` only ever moves `unpaid -> paid|advance_paid|failed` via
 * the same conditional-update guard `ConfirmOrder`/`CancelOrder` use — a
 * retried/duplicate IPN call for an already-settled order is a safe no-op
 * (returns the same outcome, no second transition), satisfying the
 * "payment callbacks are idempotent" rule.
 */
@Injectable()
export class ProcessPaymentWebhook {
  private readonly logger = new Logger(ProcessPaymentWebhook.name);

  constructor(
    @Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository,
    @Inject(ORDERING_TOKENS.PaymentGateway) private readonly paymentGateway: PaymentGateway,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: ProcessPaymentWebhookInput): Promise<ProcessPaymentWebhookResult> {
    const found = await this.orders.findByPaymentSessionKey(input.sessionKey);
    if (!found) {
      this.logger.warn(`IPN received for an unrecognised session key — ignored.`);
      return { outcome: "ignored" };
    }
    const { order } = found;

    const verification = await this.paymentGateway.verifyTransaction({
      sessionKey: input.sessionKey,
      orderId: order.id,
    });

    if (verification.outcome === "verified") {
      const expectedPoisha = order.payableAmountForGateway.toPoisha();
      if (verification.amountPoisha !== expectedPoisha) {
        await this.reject(order.id, `amount mismatch: expected ${expectedPoisha}, gateway reported ${verification.amountPoisha}`);
        return { outcome: "rejected" };
      }

      const targetStatus = order.paymentMethod === "advance_cod" ? "advance_paid" : "paid";
      await this.orders.transitionPaymentStatus(order.id, "unpaid", targetStatus, {
        advancePaidPoisha: order.paymentMethod === "advance_cod" ? verification.amountPoisha : undefined,
      });
      await this.auditLog.record({
        actorType: "system",
        actorId: null,
        action: "ordering.payment_verified",
        entityType: "order",
        entityId: order.id,
        before: { paymentStatus: "unpaid" },
        after: { paymentStatus: targetStatus, transactionId: verification.transactionId },
      });
      return { outcome: targetStatus };
    }

    const reason =
      verification.outcome === "amount_mismatch"
        ? `gateway-reported amount mismatch: expected ${verification.expectedPoisha}, got ${verification.actualPoisha}`
        : verification.outcome;
    await this.reject(order.id, reason);
    return { outcome: "rejected" };
  }

  private async reject(orderId: string, reason: string): Promise<void> {
    await this.orders.transitionPaymentStatus(orderId, "unpaid", "failed");
    await this.auditLog.record({
      actorType: "system",
      actorId: null,
      action: "ordering.payment_rejected",
      entityType: "order",
      entityId: orderId,
      before: { paymentStatus: "unpaid" },
      after: { paymentStatus: "failed", reason },
    });
  }
}
