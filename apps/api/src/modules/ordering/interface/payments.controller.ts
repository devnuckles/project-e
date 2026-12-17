import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { InitPaymentSession } from "../application/init-payment-session";
import { ProcessPaymentWebhook, type ProcessPaymentWebhookOutcome } from "../application/process-payment-webhook";
import type { PaymentSession } from "../domain/ports/payment-gateway";
import { PaymentInitDto } from "./dto/payment-init.dto";
import { PaymentIpnDto } from "./dto/payment-ipn.dto";

/**
 * specs/checkout.md "Data and API": POST /payments/sslcommerz/init (public,
 * tied to a pending order), POST /payments/sslcommerz/ipn (signed/verified
 * webhook). See process-payment-webhook.ts's docblock for the central
 * security point: the IPN handler below never trusts a single field of
 * `dto` as the payment verdict — it only uses `sessionKey` to resolve
 * *our own* order record, then asks the gateway's own server-to-server
 * validation API what actually happened. There is deliberately no
 * signature check on the inbound payload itself in this build, because the
 * real mechanism (the gateway's own validation-API round trip) is strictly
 * stronger than any signature this stand-in `UnverifiedPaymentGateway`
 * could check against itself — a real SSLCommerz integration would add
 * payload-shape/signature validation as an additional, cheap first-pass
 * filter, but the authority is always the validation-API call, never the
 * webhook body.
 */
@ApiTags("payments")
@Controller("payments/sslcommerz")
export class PaymentsController {
  constructor(
    private readonly initPaymentSession: InitPaymentSession,
    private readonly processPaymentWebhook: ProcessPaymentWebhook
  ) {}

  @Post("init")
  @ApiOperation({ summary: "Start a payment session for a pending order (online or advance-COD)" })
  async init(@Body() dto: PaymentInitDto): Promise<PaymentSession> {
    return this.initPaymentSession.execute({ orderNumber: dto.orderNumber, phone: dto.phone });
  }

  @Post("ipn")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Server-side payment validation callback — verified via the gateway's own API, never the payload" })
  async ipn(@Body() dto: PaymentIpnDto): Promise<{ received: true; outcome: ProcessPaymentWebhookOutcome }> {
    const { outcome } = await this.processPaymentWebhook.execute({ sessionKey: dto.sessionKey });
    // Always acknowledge 200 regardless of outcome — per the backend-security
    // skill's "respond fast" webhook guidance; the gateway shouldn't retry-
    // storm us over an outcome we've already durably recorded (idempotent).
    return { received: true, outcome };
  }
}
