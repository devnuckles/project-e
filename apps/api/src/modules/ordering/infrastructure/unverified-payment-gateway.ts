import { randomUUID } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import type {
  InitPaymentSessionInput,
  PaymentGateway,
  PaymentSession,
  PaymentVerificationResult,
  VerifyTransactionInput,
} from "../domain/ports/payment-gateway";

/**
 * Stand-in until a real SSLCommerz integration is wired (same honest-
 * placeholder role as Catalog's `LoggingMediaStorage` and Identity's
 * `LoggingSmsGateway` — see those for precedent). `initSession` still
 * returns a usable-shaped session (an obviously-placeholder redirect URL
 * and a real, unique session key) so the `/payments/sslcommerz/init` →
 * `/payments/sslcommerz/ipn` round trip and its order-correlation plumbing
 * are fully exercisable end-to-end — but `verifyTransaction` **always**
 * reports `failed` and never fabricates a `verified` outcome. This means
 * the real online/advance-payment path cannot actually complete
 * (`payment_status` can never reach `paid`/`advance_paid`) until a real
 * SSLCommerz adapter replaces this one — intentional, fail-closed, and
 * called out plainly in the build report, exactly like
 * `LoggingMediaStorage` never faking a successful upload.
 */
@Injectable()
export class UnverifiedPaymentGateway implements PaymentGateway {
  private readonly logger = new Logger(UnverifiedPaymentGateway.name);

  async initSession(input: InitPaymentSessionInput): Promise<PaymentSession> {
    this.logger.warn(
      `SSLCommerz not configured — a placeholder payment session was created for order ${input.orderNumber}, but no real payment can be collected and verifyTransaction will never report it as verified.`
    );
    const sessionKey = randomUUID();
    return { redirectUrl: `about:blank#sslcommerz-not-configured-${sessionKey}`, sessionKey };
  }

  async verifyTransaction(_input: VerifyTransactionInput): Promise<PaymentVerificationResult> {
    this.logger.warn("SSLCommerz not configured — refusing to report any transaction as verified (fail closed).");
    return { outcome: "failed" };
  }
}
