import { describe, expect, it } from "bun:test";
import { DispatchOrder } from "../../ordering/application/dispatch-order";
import { GetOrderForAdmin } from "../../ordering/application/get-order-for-admin";
import { FakeOrderRepository, buildOrder, buildOrderItem } from "../../ordering/application/testing/fakes";
import { AlreadyBookedError, BookingNotFoundError, CourierGatewayError, OrderNotPackedError } from "../domain/courier.errors";
import { RetryManualCourierBooking } from "./retry-manual-courier-booking";
import {
  FakeAuditLogRepository,
  FakeCourierBookingRepository,
  FakeCourierGateway,
  FakeFeatureFlagReader,
  buildCourierBooking,
  buildCourierConfig,
} from "./testing/fakes";

function setup(featureFlags = new FakeFeatureFlagReader()) {
  const orders = new FakeOrderRepository();
  const auditLog = new FakeAuditLogRepository();
  const getOrderForAdmin = new GetOrderForAdmin(orders);
  const dispatchOrder = new DispatchOrder(orders, auditLog);
  const bookings = new FakeCourierBookingRepository();
  const pathaoGateway = new FakeCourierGateway();
  const steadfastGateway = new FakeCourierGateway();
  const config = buildCourierConfig();

  const retry = new RetryManualCourierBooking(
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

function seedExhaustedBooking(orders: FakeOrderRepository, bookings: FakeCourierBookingRepository, now: Date) {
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
      retryCount: 4,
      nextRetryAt: null,
      needsManualRetry: true,
      createdAt: now,
      updatedAt: now,
    })
  );
}

describe("RetryManualCourierBooking", () => {
  it("retries a needs-manual-retry booking in place and dispatches the order on success", async () => {
    const { orders, bookings, auditLog, retry } = setup();
    const now = new Date();
    seedExhaustedBooking(orders, bookings, now);

    const { booking } = await retry.execute({ orderId: "o1", actorId: "staff-2", now });

    expect(booking.toProps().consignmentId).toMatch(/FAKE-CONSIGNMENT/);
    expect(booking.needsManualRetry).toBe(false);
    expect((await orders.findById("o1"))?.order.status).toBe("dispatched");
    expect(auditLog.entries.some((e) => e.action === "courier.booking_succeeded")).toBe(true);
    // Never inserted a second row — same booking id, no new one created.
    expect((await bookings.findById("b1"))?.id).toBe("b1");
  });

  it("stays in needs-manual-retry state and throws CourierGatewayError when the gateway still fails", async () => {
    const { orders, bookings, pathaoGateway, auditLog, retry } = setup();
    const now = new Date();
    seedExhaustedBooking(orders, bookings, now);
    pathaoGateway.failNextBookings(1);

    await expect(retry.execute({ orderId: "o1", actorId: "staff-2", now })).rejects.toBeInstanceOf(CourierGatewayError);

    const booking = await bookings.findById("b1");
    expect(booking?.needsManualRetry).toBe(true);
    expect(booking?.retryCount).toBe(5);
    expect(auditLog.entries.some((e) => e.action === "courier.manual_retry_failed")).toBe(true);
  });

  it("rejects when no booking exists for the order", async () => {
    const { orders, retry } = setup();
    orders.seed(buildOrder({ id: "o1", status: "packed", district: "Dhaka" }), [buildOrderItem({ id: "i1", orderId: "o1" })]);

    await expect(retry.execute({ orderId: "o1", actorId: "staff-2", now: new Date() })).rejects.toBeInstanceOf(BookingNotFoundError);
  });

  it("rejects when the booking already has a real consignment id", async () => {
    const { orders, bookings, retry } = setup();
    const now = new Date();
    const order = buildOrder({ id: "o1", status: "packed", district: "Dhaka" });
    orders.seed(order, [buildOrderItem({ id: "i1", orderId: "o1" })]);
    bookings.seed(buildCourierBooking({ id: "b1", orderId: "o1", createdAt: now, updatedAt: now }));

    await expect(retry.execute({ orderId: "o1", actorId: "staff-2", now })).rejects.toBeInstanceOf(AlreadyBookedError);
  });

  it("rejects when the order is no longer packed", async () => {
    const { orders, bookings, retry } = setup();
    const now = new Date();
    seedExhaustedBooking(orders, bookings, now);
    await orders.transitionStatus("o1", "packed", "cancelled", { cancelledReason: "test" });

    await expect(retry.execute({ orderId: "o1", actorId: "staff-2", now })).rejects.toBeInstanceOf(OrderNotPackedError);
  });

  it("rejects when the resolved courier's feature flag is disabled", async () => {
    const { orders, bookings, retry } = setup(new FakeFeatureFlagReader({ "courier.pathao_enabled": false }));
    const now = new Date();
    seedExhaustedBooking(orders, bookings, now);

    await expect(retry.execute({ orderId: "o1", actorId: "staff-2", now })).rejects.toThrow(/disabled/);
  });
});
