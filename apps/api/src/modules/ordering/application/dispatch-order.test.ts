import { describe, expect, it } from "bun:test";
import { DispatchOrder } from "./dispatch-order";
import { FakeAuditLogRepository, FakeOrderRepository, buildOrder } from "./testing/fakes";

describe("DispatchOrder", () => {
  function setup() {
    const orders = new FakeOrderRepository();
    const auditLog = new FakeAuditLogRepository();
    const dispatchOrder = new DispatchOrder(orders, auditLog);
    return { orders, auditLog, dispatchOrder };
  }

  it("dispatches a packed order and audit-logs it", async () => {
    const { orders, auditLog, dispatchOrder } = setup();
    orders.seed(buildOrder({ id: "o1", status: "packed" }));

    const result = await dispatchOrder.execute({ orderId: "o1", now: new Date(), actorId: "staff-1" });

    expect(result.dispatched).toBe(true);
    expect((await orders.findById("o1"))?.order.status).toBe("dispatched");
    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]?.action).toBe("ordering.order_dispatched");
    expect(auditLog.entries[0]?.actorId).toBe("staff-1");
  });

  it("is a safe no-op for an order that is not packed", async () => {
    const { orders, auditLog, dispatchOrder } = setup();
    orders.seed(buildOrder({ id: "o1", status: "confirmed" }));

    const result = await dispatchOrder.execute({ orderId: "o1", now: new Date() });

    expect(result.dispatched).toBe(false);
    expect((await orders.findById("o1"))?.order.status).toBe("confirmed");
    expect(auditLog.entries).toHaveLength(0);
  });

  it("is a safe no-op for an unknown order id", async () => {
    const { dispatchOrder } = setup();
    const result = await dispatchOrder.execute({ orderId: "missing", now: new Date() });
    expect(result.dispatched).toBe(false);
  });

  it("only one of two concurrent dispatch attempts wins the race", async () => {
    const { orders, dispatchOrder } = setup();
    orders.seed(buildOrder({ id: "o1", status: "packed" }));

    const [first, second] = await Promise.all([
      dispatchOrder.execute({ orderId: "o1", now: new Date() }),
      dispatchOrder.execute({ orderId: "o1", now: new Date() }),
    ]);

    const outcomes = [first.dispatched, second.dispatched].sort();
    expect(outcomes).toEqual([false, true]);
  });
});
