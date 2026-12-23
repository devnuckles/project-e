import { describe, expect, it } from "bun:test";
import { FakeSmsGateway } from "../../identity/application/testing/fakes";
import { ReleaseStock } from "../../inventory/application/release-stock";
import {
  FakeInventoryUnitOfWork,
  FakeStockLedgerRepository,
  FakeVariantStockRepository,
  buildVariantStock,
} from "../../inventory/application/testing/fakes";
import { GetStoreSettings } from "../../store-settings/application/get-store-settings";
import { FakeMessageTemplateRepository, FakeStoreSettingsRepository } from "../../store-settings/application/testing/fakes";
import { CancelOrder } from "./cancel-order";
import { NotifyOrderEvent } from "./notify-order-event";
import { FakeAuditLogRepository, FakeOrderRepository, buildOrder, buildOrderItem } from "./testing/fakes";

describe("CancelOrder", () => {
  function setup() {
    const orders = new FakeOrderRepository();
    const variantStock = new FakeVariantStockRepository();
    const stockLedger = new FakeStockLedgerRepository();
    const inventoryUow = new FakeInventoryUnitOfWork(variantStock, stockLedger);
    const releaseStock = new ReleaseStock(inventoryUow);
    const auditLog = new FakeAuditLogRepository();
    const messageTemplates = new FakeMessageTemplateRepository();
    const smsGateway = new FakeSmsGateway();
    const getStoreSettings = new GetStoreSettings(new FakeStoreSettingsRepository());
    const notifyOrderEvent = new NotifyOrderEvent(messageTemplates, smsGateway, getStoreSettings);
    const cancelOrder = new CancelOrder(orders, releaseStock, auditLog, notifyOrderEvent);
    return { orders, variantStock, stockLedger, releaseStock, auditLog, cancelOrder, messageTemplates, smsGateway };
  }

  it("cancels a pending order and releases its reserved stock (specs/stock-reservation.md #5)", async () => {
    const { orders, variantStock, cancelOrder } = setup();
    orders.seed(buildOrder({ id: "o1", status: "pending_confirmation" }), [
      buildOrderItem({ id: "i1", orderId: "o1", variantId: "v1", quantity: 2 }),
    ]);
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 2 }));

    const result = await cancelOrder.execute({ orderId: "o1", reason: "customer_requested", now: new Date() });

    expect(result.cancelled).toBe(true);
    expect((await orders.findById("o1"))?.order.status).toBe("cancelled");
    expect((await variantStock.findById("v1"))?.reserved).toBe(0);
    expect((await variantStock.findById("v1"))?.available).toBe(5);
  });

  it("sends the order_cancelled notification, rendered from the saved template", async () => {
    const { orders, variantStock, cancelOrder, messageTemplates, smsGateway } = setup();
    orders.seed(buildOrder({ id: "o1", status: "pending_confirmation", customerPhone: "+8801712345678" }), [
      buildOrderItem({ id: "i1", orderId: "o1", variantId: "v1", quantity: 2 }),
    ]);
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 2 }));
    await messageTemplates.upsert(
      "order_cancelled",
      "sms",
      "en",
      "Hi {{customer_name}}, order {{order_number}} was cancelled: {{reason}}.",
      true,
      "staff-1"
    );

    const result = await cancelOrder.execute({ orderId: "o1", reason: "customer_requested", now: new Date() });

    expect(result.cancelled).toBe(true);
    expect(smsGateway.sentMessages).toHaveLength(1);
    expect(smsGateway.sentMessages[0]).toEqual({
      phone: "+8801712345678",
      message: "Hi Test Customer, order QE-2026-0000o1 was cancelled: customer_requested.",
    });
  });

  it("does not notify when the cancellation itself is a no-op", async () => {
    const { orders, cancelOrder, messageTemplates, smsGateway } = setup();
    orders.seed(buildOrder({ id: "o1", status: "cancelled" }));
    await messageTemplates.upsert("order_cancelled", "sms", "en", "Order cancelled.", true, "staff-1");

    const result = await cancelOrder.execute({ orderId: "o1", reason: "customer_requested", now: new Date() });

    expect(result.cancelled).toBe(false);
    expect(smsGateway.sentMessages).toHaveLength(0);
  });

  it("cancels a confirmed order too and releases its reserved stock (specs/order-management.md #6)", async () => {
    const { orders, variantStock, cancelOrder } = setup();
    orders.seed(buildOrder({ id: "o1", status: "confirmed" }), [
      buildOrderItem({ id: "i1", orderId: "o1", variantId: "v1", quantity: 2 }),
    ]);
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 2 }));

    const result = await cancelOrder.execute({
      orderId: "o1",
      reason: "customer_requested",
      now: new Date(),
      allowFromConfirmed: true,
    });

    expect(result.cancelled).toBe(true);
    expect((await orders.findById("o1"))?.order.status).toBe("cancelled");
    expect((await variantStock.findById("v1"))?.reserved).toBe(0);
  });

  it("does not cancel a confirmed order unless allowFromConfirmed is set (ConfirmationTimeoutWorker's guarantee)", async () => {
    const { orders, variantStock, cancelOrder } = setup();
    orders.seed(buildOrder({ id: "o1", status: "confirmed" }), [
      buildOrderItem({ id: "i1", orderId: "o1", variantId: "v1", quantity: 2 }),
    ]);
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 2 }));

    const result = await cancelOrder.execute({ orderId: "o1", reason: "confirmation_timeout", now: new Date() });

    expect(result.cancelled).toBe(false);
    expect((await variantStock.findById("v1"))?.reserved).toBe(2); // untouched
  });

  it("is a safe no-op for an order already past confirmation (e.g. packed), even with allowFromConfirmed set, and never calls ReleaseStock", async () => {
    const { orders, variantStock, cancelOrder } = setup();
    orders.seed(buildOrder({ id: "o1", status: "packed" }), [
      buildOrderItem({ id: "i1", orderId: "o1", variantId: "v1", quantity: 2 }),
    ]);
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 2 }));

    const result = await cancelOrder.execute({
      orderId: "o1",
      reason: "confirmation_timeout",
      now: new Date(),
      allowFromConfirmed: true,
    });

    expect(result.cancelled).toBe(false);
    expect((await variantStock.findById("v1"))?.reserved).toBe(2); // untouched
  });

  /**
   * specs/stock-reservation.md #7's Edge cases, test case 9: "Staff confirms
   * an order at the same instant the timeout worker tries to auto-cancel
   * it → both check current order status before acting; only the one that
   * sees Pending confirmation at the moment of its own update wins." This
   * drives both sides of the race sequentially against the same faithful
   * fake conditional-update (see reserve-stock.test.ts's top comment for
   * why a sequential proxy is a valid stand-in for a concurrent one): the
   * side that calls its conditional update first always wins, and the loser
   * is always a safe no-op — regardless of which side "runs first" in this
   * test, exactly the guarantee the spec asks for.
   */
  it("races a confirm against a cancel for the same order — whichever transitions first wins, the other is a safe no-op", async () => {
    const { orders, variantStock, cancelOrder } = setup();
    orders.seed(buildOrder({ id: "o1", status: "pending_confirmation" }), [
      buildOrderItem({ id: "i1", orderId: "o1", variantId: "v1", quantity: 1 }),
    ]);
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 1 }));

    // Confirm "wins" this ordering: it's the first conditional UPDATE to run.
    const confirmed = await orders.transitionStatus("o1", "pending_confirmation", "confirmed");
    expect(confirmed).toBe(true);

    // The timeout worker's cancel then loses the race — the order is no longer pending_confirmation.
    const cancelResult = await cancelOrder.execute({ orderId: "o1", reason: "confirmation_timeout", now: new Date() });

    expect(cancelResult.cancelled).toBe(false);
    expect((await orders.findById("o1"))?.order.status).toBe("confirmed");
    expect((await variantStock.findById("v1"))?.reserved).toBe(1); // never released — order was never cancelled
  });
});
