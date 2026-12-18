import { describe, expect, it } from "bun:test";
import { DispatchOrder } from "../../ordering/application/dispatch-order";
import { GetOrderForAdmin } from "../../ordering/application/get-order-for-admin";
import { FakeOrderRepository, buildOrder, buildOrderItem } from "../../ordering/application/testing/fakes";
import { RetryFailedCourierBookings } from "./retry-failed-courier-bookings";
import {
  FakeAuditLogRepository,
  FakeCourierBookingRepository,
  FakeCourierGateway,
  FakeFeatureFlagReader,
  buildCourierBooking,
  buildCourierConfig,
} from "./testing/fakes";

function setup() {
  const orders = new FakeOrderRepository();
  const auditLog = new FakeAuditLogRepository();
  const getOrderForAdmin = new GetOrderForAdmin(orders);
  const dispatchOrder = new DispatchOrder(orders, auditLog);
  const bookings = new FakeCourierBookingRepository();
  const pathaoGateway = new FakeCourierGateway();
  const steadfastGateway = new FakeCourierGateway();
  const featureFlags = new FakeFeatureFlagReader();
  const config = buildCourierConfig();

  const retry = new RetryFailedCourierBookings(
    getOrderForAdmin,
    dispatchOrder,
    bookings,
    pathaoGateway,
    steadfastGateway,
    config,
    featureFlags,
    auditLog
  );

  return { orders, bookings, pathaoGateway, auditLog, retry };
}

function seedQueuedBooking(orders: FakeOrderRepository, bookings: FakeCourierBookingRepository, now: Date) {
  const order = buildOrder({ id: "o1", status: "packed", district: "Dhaka" });
  orders.seed(order, [buildOrderItem({ id: "i1", orderId: "o1" })]);
  bookings.seed(
    buildCourierBooking({
      id: "b1",
      orderId: "o1",
      courier: "pathao",
      consignmentId: null,
      trackingCode: null,
      status: "queued_for_retry",
      statusCheckedAt: null,
      codAmountPoisha: 157000,
      bookedBy: "staff-1",
      bookedAt: null,
      lastError: "Simulated courier API downtime",
      retryCount: 0,
      nextRetryAt: new Date(now.getTime() - 1000),
      needsManualRetry: false,
      createdAt: now,
      updatedAt: now,
    })
  );
}

describe("RetryFailedCourierBookings", () => {
  it("test case 4: succeeds once the courier API recovers", async () => {
    const { orders, bookings, retry } = setup();
    const now = new Date();
    seedQueuedBooking(orders, bookings, now);

    const results = await retry.execute(now);

    expect(results).toEqual([{ bookingId: "b1", orderId: "o1", outcome: "succeeded" }]);
    expect((await orders.findById("o1"))?.order.status).toBe("dispatched");
    expect((await bookings.findById("b1"))?.toProps().consignmentId).toMatch(/FAKE-CONSIGNMENT/);
  });

  it("test case 5: retry budget exhausted after 4 failed attempts → flagged needs manual retry, no infinite loop", async () => {
    const { orders, bookings, pathaoGateway, auditLog, retry } = setup();
    const now = new Date();
    seedQueuedBooking(orders, bookings, now);
    pathaoGateway.failNextBookings(100);

    // retryCount starts at 0 (the initial failure already happened in BookCourier).
    // 4 more failed retries exhausts config.retryBackoffMinutes.length (4).
    let current = now;
    for (let i = 0; i < 4; i += 1) {
      const results = await retry.execute(current);
      expect(results).toHaveLength(1);
      const booking = await bookings.findById("b1");
      if (i < 3) {
        expect(results[0]?.outcome).toBe("retry_scheduled");
        expect(booking?.needsManualRetry).toBe(false);
        current = new Date(booking!.nextRetryAt!.getTime() + 1);
      } else {
        expect(results[0]?.outcome).toBe("needs_manual_retry");
        expect(booking?.needsManualRetry).toBe(true);
        expect(booking?.nextRetryAt).toBeNull();
      }
    }

    // No infinite loop: once flagged, it no longer shows up as due.
    const due = await retry.execute(new Date(current.getTime() + 10 * 60 * 60 * 1000));
    expect(due).toHaveLength(0);
    expect(auditLog.entries.some((e) => e.action === "courier.retry_exhausted")).toBe(true);
  });

  it("skips a booking whose order is no longer packed", async () => {
    const { orders, bookings, retry } = setup();
    const now = new Date();
    seedQueuedBooking(orders, bookings, now);
    await orders.transitionStatus("o1", "packed", "cancelled", { cancelledReason: "test" });

    const results = await retry.execute(now);

    expect(results).toEqual([{ bookingId: "b1", orderId: "o1", outcome: "skipped" }]);
  });
});
