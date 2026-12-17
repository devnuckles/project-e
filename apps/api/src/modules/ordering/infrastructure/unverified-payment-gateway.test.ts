import { describe, expect, it } from "bun:test";
import { UnverifiedPaymentGateway } from "./unverified-payment-gateway";

describe("UnverifiedPaymentGateway", () => {
  it("initSession returns a usable-shaped, placeholder session", async () => {
    const gateway = new UnverifiedPaymentGateway();
    const session = await gateway.initSession({
      orderId: "o1",
      orderNumber: "QE-2026-000001",
      amountPoisha: 100,
      customerPhone: "+8801712345678",
    });
    expect(session.sessionKey).toBeTruthy();
    expect(session.redirectUrl).toContain("not-configured");
  });

  it("fails closed: verifyTransaction never reports a payment as verified, regardless of input", async () => {
    const gateway = new UnverifiedPaymentGateway();
    const result = await gateway.verifyTransaction({ sessionKey: "anything", orderId: "o1" });
    expect(result.outcome).toBe("failed");
  });
});
