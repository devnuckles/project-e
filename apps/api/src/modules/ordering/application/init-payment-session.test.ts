import { describe, expect, it } from "bun:test";
import { OrderNotFoundError, OrderNotPayableError } from "../domain/ordering.errors";
import { InitPaymentSession } from "./init-payment-session";
import { FakeOrderRepository, FakePaymentGateway, buildOrder } from "./testing/fakes";

describe("InitPaymentSession", () => {
  function setup() {
    const orders = new FakeOrderRepository();
    const paymentGateway = new FakePaymentGateway();
    const initPaymentSession = new InitPaymentSession(orders, paymentGateway);
    return { orders, paymentGateway, initPaymentSession };
  }

  it("starts a session for a pending, unpaid, non-COD order and records the session key for IPN correlation", async () => {
    const { orders, paymentGateway, initPaymentSession } = setup();
    orders.seed(
      buildOrder({
        id: "o1",
        orderNumber: "QE-2026-000001",
        customerPhone: "+8801712345678",
        paymentMethod: "online",
        paymentStatus: "unpaid",
        status: "pending_confirmation",
        totalPoisha: 157_000,
      })
    );

    const session = await initPaymentSession.execute({ orderNumber: "QE-2026-000001", phone: "01712345678" });

    expect(session.sessionKey).toBeTruthy();
    expect(paymentGateway.initCalls).toHaveLength(1);
    expect(paymentGateway.initCalls[0]?.amountPoisha).toBe(157_000);
    expect((await orders.findById("o1"))?.order.toProps().paymentGatewaySessionKey).toBe(session.sessionKey);
  });

  it("uses only the delivery charge as the payable amount for advance_cod", async () => {
    const { orders, paymentGateway, initPaymentSession } = setup();
    orders.seed(
      buildOrder({
        id: "o1",
        orderNumber: "QE-2026-000002",
        customerPhone: "+8801712345678",
        paymentMethod: "advance_cod",
        paymentStatus: "unpaid",
        status: "pending_confirmation",
        deliveryChargePoisha: 13000,
        totalPoisha: 163_000,
      })
    );

    await initPaymentSession.execute({ orderNumber: "QE-2026-000002", phone: "01712345678" });

    expect(paymentGateway.initCalls[0]?.amountPoisha).toBe(13000);
  });

  it("never leaks order existence for a mismatched phone", async () => {
    const { orders, initPaymentSession } = setup();
    orders.seed(buildOrder({ id: "o1", orderNumber: "QE-2026-000001", customerPhone: "+8801712345678" }));

    await expect(
      initPaymentSession.execute({ orderNumber: "QE-2026-000001", phone: "01999999999" })
    ).rejects.toThrow(OrderNotFoundError);
  });

  it("rejects a COD order — it doesn't need an online payment session", async () => {
    const { orders, initPaymentSession } = setup();
    orders.seed(
      buildOrder({ id: "o1", orderNumber: "QE-2026-000001", customerPhone: "+8801712345678", paymentMethod: "cod" })
    );

    await expect(
      initPaymentSession.execute({ orderNumber: "QE-2026-000001", phone: "01712345678" })
    ).rejects.toThrow(OrderNotPayableError);
  });

  it("rejects an order that's already paid — never starts a second session", async () => {
    const { orders, initPaymentSession } = setup();
    orders.seed(
      buildOrder({
        id: "o1",
        orderNumber: "QE-2026-000001",
        customerPhone: "+8801712345678",
        paymentMethod: "online",
        paymentStatus: "paid",
      })
    );

    await expect(
      initPaymentSession.execute({ orderNumber: "QE-2026-000001", phone: "01712345678" })
    ).rejects.toThrow(OrderNotPayableError);
  });
});
