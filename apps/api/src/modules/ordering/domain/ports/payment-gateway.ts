export interface PaymentSession {
  readonly redirectUrl: string;
  readonly sessionKey: string;
}

export interface InitPaymentSessionInput {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly amountPoisha: number;
  readonly customerPhone: string;
}

export interface VerifyTransactionInput {
  readonly sessionKey: string;
  readonly orderId: string;
}

/**
 * specs/checkout.md #11/#28, Edge cases, Security notes: "verified only via
 * the server's own validation-API call"; this is never driven by whatever
 * the browser redirect or an inbound IPN payload claims. Judgment call on
 * the exact shape (the spec doesn't pin one down): `verified` carries the
 * gateway's own reported amount so the caller can still compare it against
 * the order's expected amount as defense in depth even when the gateway
 * itself claims success (see process-payment-webhook.ts) —
 * `amount_mismatch` is for when the gateway itself flags a mismatch,
 * `not_found` for an unrecognised session, `failed` for anything else
 * (cancelled, expired, generic decline).
 */
export type PaymentVerificationResult =
  | { readonly outcome: "verified"; readonly amountPoisha: number; readonly transactionId: string }
  | { readonly outcome: "amount_mismatch"; readonly expectedPoisha: number; readonly actualPoisha: number }
  | { readonly outcome: "not_found" }
  | { readonly outcome: "failed" };

export interface PaymentGateway {
  initSession(input: InitPaymentSessionInput): Promise<PaymentSession>;
  verifyTransaction(input: VerifyTransactionInput): Promise<PaymentVerificationResult>;
}
