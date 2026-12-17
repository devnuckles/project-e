import { describe, expect, it } from "bun:test";
import { ConfirmOrder } from "./confirm-order";
import { FakeAuditLogRepository, FakeOrderRepository, buildOrder } from "./testing/fakes";

describe("ConfirmOrder", () => {
  function setup() {
    const orders = new FakeOrderRepository();
    const auditLog = new FakeAuditLogRepository();
    const confirmOrder = new ConfirmOrder(orders, auditLog);
    return { orders, auditLog, confirmOrder };
  }

  it("confirms a pending_confirmation order and audit-logs it", async () => {
    const { orders, auditLog, confirmOrder } = setup();
    orders.seed(buildOrder({ id: "o1", status: "pending_confirmation" }));

    const result = await confirmOrder.execute({ orderId: "o1", now: new Date() });

    expect(result.confirmed).toBe(true);
    expect((await orders.findById("o1"))?.order.status).toBe("confirmed");
    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]?.action).toBe("ordering.order_confirmed");
  });

  it("is a safe no-op for an order that is no longer pending_confirmation", async () => {
    const { orders, auditLog, confirmOrder } = setup();
    orders.seed(buildOrder({ id: "o1", status: "cancelled" }));

    const result = await confirmOrder.execute({ orderId: "o1", now: new Date() });

    expect(result.confirmed).toBe(false);
    expect((await orders.findById("o1"))?.order.status).toBe("cancelled");
    expect(auditLog.entries).toHaveLength(0);
  });

  it("is a safe no-op for an unknown order id", async () => {
    const { confirmOrder } = setup();
    const result = await confirmOrder.execute({ orderId: "missing", now: new Date() });
    expect(result.confirmed).toBe(false);
  });
});
