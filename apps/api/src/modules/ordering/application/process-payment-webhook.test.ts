import { describe, expect, it } from "bun:test";
import { ProcessPaymentWebhook } from "./process-payment-webhook";
import { FakeAuditLogRepository, FakeOrderRepository, FakePaymentGateway, buildOrder } from "./testing/fakes";

describe("ProcessPaymentWebhook", () => {
  function setup() {
    const orders = new FakeOrderRepository();
    const paymentGateway = new FakePaymentGateway();
    const auditLog = new FakeAuditLogRepository();
    const processPaymentWebhook = new ProcessPaymentWebhook(orders, paymentGateway, auditLog);
    return { orders, paymentGateway, auditLog, processPaymentWebhook };
  }

  it("test case 2: a server-verified online payment moves payment_status to paid", async () => {
    const { orders, paymentGateway, processPaymentWebhook } = setup();
    orders.seed(
      buildOrder({
        id: "o1",
        paymentMethod: "online",
        paymentStatus: "unpaid",
        totalPoisha: 157_000,
        paymentGatewaySessionKey: "sess-1",
      })
    );
    paymentGateway.setVerificationResult("sess-1", { outcome: "verified", amountPoisha: 157_000, transactionId: "tx-1" });

    const result = await processPaymentWebhook.execute({ sessionKey: "sess-1" });

    expect(result.outcome).toBe("paid");
    expect((await orders.findById("o1"))?.order.paymentStatus).toBe("paid");
  });

  it("test case 3: a server-verified advance payment moves payment_status to advance_paid and records the amount", async () => {
    const { orders, paymentGateway, processPaymentWebhook } = setup();
    orders.seed(
      buildOrder({
        id: "o1",
        paymentMethod: "advance_cod",
        paymentStatus: "unpaid",
        deliveryChargePoisha: 13000,
        totalPoisha: 163_000,
        paymentGatewaySessionKey: "sess-2",
      })
    );
    paymentGateway.setVerificationResult("sess-2", { outcome: "verified", amountPoisha: 13000, transactionId: "tx-2" });

    const result = await processPaymentWebhook.execute({ sessionKey: "sess-2" });

    expect(result.outcome).toBe("advance_paid");
    const after = await orders.findById("o1");
    expect(after?.order.paymentStatus).toBe("advance_paid");
    expect(after?.order.toProps().advancePaidPoisha).toBe(13000);
  });

  it("test case 4: a failed/cancelled advance payment never reaches advance_paid", async () => {
    const { orders, paymentGateway, processPaymentWebhook } = setup();
    orders.seed(
      buildOrder({
        id: "o1",
        paymentMethod: "advance_cod",
        paymentStatus: "unpaid",
        paymentGatewaySessionKey: "sess-3",
      })
    );
    paymentGateway.setVerificationResult("sess-3", { outcome: "failed" });

    const result = await processPaymentWebhook.execute({ sessionKey: "sess-3" });

    expect(result.outcome).toBe("rejected");
    expect((await orders.findById("o1"))?.order.paymentStatus).toBe("failed");
  });

  it("test case 9: a forged callback with a tampered amount is rejected even though the gateway said 'verified'", async () => {
    const { orders, paymentGateway, processPaymentWebhook } = setup();
    orders.seed(
      buildOrder({
        id: "o1",
        paymentMethod: "online",
        paymentStatus: "unpaid",
        totalPoisha: 157_000,
        paymentGatewaySessionKey: "sess-4",
      })
    );
    // Gateway claims "verified" but reports an amount that doesn't match the order — defense in depth.
    paymentGateway.setVerificationResult("sess-4", { outcome: "verified", amountPoisha: 100, transactionId: "tx-forged" });

    const result = await processPaymentWebhook.execute({ sessionKey: "sess-4" });

    expect(result.outcome).toBe("rejected");
    expect((await orders.findById("o1"))?.order.paymentStatus).toBe("failed");
  });

  it("test case 9 (variant): an amount_mismatch verdict from the gateway itself is also rejected", async () => {
    const { orders, paymentGateway, processPaymentWebhook } = setup();
    orders.seed(
      buildOrder({ id: "o1", paymentMethod: "online", paymentStatus: "unpaid", paymentGatewaySessionKey: "sess-5" })
    );
    paymentGateway.setVerificationResult("sess-5", { outcome: "amount_mismatch", expectedPoisha: 157_000, actualPoisha: 1 });

    const result = await processPaymentWebhook.execute({ sessionKey: "sess-5" });

    expect(result.outcome).toBe("rejected");
    expect((await orders.findById("o1"))?.order.paymentStatus).toBe("failed");
  });

  it("ignores a webhook for an unrecognised session key without throwing", async () => {
    const { processPaymentWebhook } = setup();
    const result = await processPaymentWebhook.execute({ sessionKey: "unknown" });
    expect(result.outcome).toBe("ignored");
  });

  it("is idempotent: a retried verified callback for an already-paid order never double-processes", async () => {
    const { orders, paymentGateway, processPaymentWebhook } = setup();
    orders.seed(
      buildOrder({
        id: "o1",
        paymentMethod: "online",
        paymentStatus: "unpaid",
        totalPoisha: 157_000,
        paymentGatewaySessionKey: "sess-6",
      })
    );
    paymentGateway.setVerificationResult("sess-6", { outcome: "verified", amountPoisha: 157_000, transactionId: "tx-6" });

    await processPaymentWebhook.execute({ sessionKey: "sess-6" });
    const second = await processPaymentWebhook.execute({ sessionKey: "sess-6" });

    expect(second.outcome).toBe("paid");
    expect((await orders.findById("o1"))?.order.paymentStatus).toBe("paid");
  });
});
