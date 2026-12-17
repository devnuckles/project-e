import { describe, expect, it } from "bun:test";
import { OrderNotFoundError } from "../domain/ordering.errors";
import { GetOrderForTracking } from "./get-order-for-tracking";
import { FakeOrderRepository, buildOrder, buildOrderingConfig } from "./testing/fakes";

describe("GetOrderForTracking", () => {
  function setup() {
    const orders = new FakeOrderRepository();
    orders.seed(buildOrder({ id: "o1", orderNumber: "QE-2026-000001", customerPhone: "+8801712345678" }));
    const config = buildOrderingConfig();
    const getOrderForTracking = new GetOrderForTracking(orders, { consume: async () => true, reset: async () => {} }, config);
    return { orders, getOrderForTracking };
  }

  it("returns the order when the order number and phone match (ownership check)", async () => {
    const { getOrderForTracking } = setup();
    const found = await getOrderForTracking.execute({
      orderNumber: "QE-2026-000001",
      phone: "01712345678",
      ip: "1.2.3.4",
      now: new Date(),
    });
    expect(found.order.orderNumber).toBe("QE-2026-000001");
  });

  it("never leaks a different customer's order — a mismatched phone 404s the same as an unknown order number", async () => {
    const { getOrderForTracking } = setup();
    await expect(
      getOrderForTracking.execute({ orderNumber: "QE-2026-000001", phone: "01999999999", ip: "1.2.3.4", now: new Date() })
    ).rejects.toThrow(OrderNotFoundError);

    await expect(
      getOrderForTracking.execute({ orderNumber: "QE-2026-999999", phone: "01712345678", ip: "1.2.3.4", now: new Date() })
    ).rejects.toThrow(OrderNotFoundError);
  });
});
