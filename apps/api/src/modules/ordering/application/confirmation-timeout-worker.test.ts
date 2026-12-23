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
import { ConfirmOrder } from "./confirm-order";
import { ConfirmationTimeoutWorker } from "./confirmation-timeout-worker";
import { NotifyOrderEvent } from "./notify-order-event";
import { FakeAuditLogRepository, FakeOrderRepository, buildOrder, buildOrderItem, buildOrderingConfig } from "./testing/fakes";

describe("ConfirmationTimeoutWorker", () => {
  function setup() {
    const orders = new FakeOrderRepository();
    const variantStock = new FakeVariantStockRepository();
    const stockLedger = new FakeStockLedgerRepository();
    const inventoryUow = new FakeInventoryUnitOfWork(variantStock, stockLedger);
    const releaseStock = new ReleaseStock(inventoryUow);
    const auditLog = new FakeAuditLogRepository();
    const notifyOrderEvent = new NotifyOrderEvent(
      new FakeMessageTemplateRepository(),
      new FakeSmsGateway(),
      new GetStoreSettings(new FakeStoreSettingsRepository())
    );
    const cancelOrder = new CancelOrder(orders, releaseStock, auditLog, notifyOrderEvent);
    const confirmOrder = new ConfirmOrder(orders, auditLog);
    const config = buildOrderingConfig({ confirmationTimeoutHours: 24 });
    const worker = new ConfirmationTimeoutWorker(orders, config, cancelOrder);
    return { orders, variantStock, auditLog, worker, cancelOrder, confirmOrder };
  }

  it("specs/stock-reservation.md #7: cancels Pending confirmation orders older than the timeout and releases their stock", async () => {
    const { orders, variantStock, worker } = setup();
    const now = new Date("2026-01-02T00:00:00Z");
    const old = new Date(now.getTime() - 25 * 60 * 60 * 1000); // 25h old
    orders.seed(buildOrder({ id: "stale", status: "pending_confirmation", createdAt: old }), [
      buildOrderItem({ id: "i1", orderId: "stale", variantId: "v1", quantity: 1 }),
    ]);
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 1 }));

    const results = await worker.execute(now);

    expect(results).toEqual([{ orderId: "stale", cancelled: true }]);
    expect((await orders.findById("stale"))?.order.status).toBe("cancelled");
    expect((await variantStock.findById("v1"))?.reserved).toBe(0);
  });

  it("leaves orders younger than the timeout untouched", async () => {
    const { orders, worker } = setup();
    const now = new Date("2026-01-02T00:00:00Z");
    const recent = new Date(now.getTime() - 1 * 60 * 60 * 1000); // 1h old
    orders.seed(buildOrder({ id: "fresh", status: "pending_confirmation", createdAt: recent }));

    const results = await worker.execute(now);

    expect(results).toEqual([]);
    expect((await orders.findById("fresh"))?.order.status).toBe("pending_confirmation");
  });

  /**
   * specs/stock-reservation.md test case 9, applied to Ordering's own
   * entities: "Staff confirms an order in the same second the timeout
   * worker tries to cancel it → exactly one outcome happens." Driven
   * sequentially (see cancel-order.test.ts's race test for the full
   * reasoning) — here the confirm happens first, then the worker runs and
   * must treat that order as a safe no-op instead of cancelling it.
   */
  it("never cancels an order a confirm already won the race on, even though it was still due by age", async () => {
    const { orders, variantStock, worker, confirmOrder } = setup();
    const now = new Date("2026-01-02T00:00:00Z");
    const old = new Date(now.getTime() - 25 * 60 * 60 * 1000);
    orders.seed(buildOrder({ id: "stale", status: "pending_confirmation", createdAt: old }), [
      buildOrderItem({ id: "i1", orderId: "stale", variantId: "v1", quantity: 1 }),
    ]);
    variantStock.seed(buildVariantStock({ variantId: "v1", onHand: 5, reserved: 1 }));

    // Staff confirms first.
    const confirmResult = await confirmOrder.execute({ orderId: "stale", now });
    expect(confirmResult.confirmed).toBe(true);

    // The worker's query for "still pending_confirmation and old" no
    // longer matches this order — same as a real `WHERE status =
    // 'pending_confirmation'` query would behave post-commit.
    const results = await worker.execute(now);

    expect(results).toEqual([]);
    expect((await orders.findById("stale"))?.order.status).toBe("confirmed");
    expect((await variantStock.findById("v1"))?.reserved).toBe(1);
  });
});
