import { describe, expect, it } from "bun:test";
import { FeatureDisabledDomainError } from "../../shared/domain/domain-error";
import { DispatchOrder } from "../../ordering/application/dispatch-order";
import { GetOrderForAdmin } from "../../ordering/application/get-order-for-admin";
import { FakeOrderRepository, buildOrder, buildOrderItem } from "../../ordering/application/testing/fakes";
import { BookCourier } from "./book-courier";
import { AlreadyBookedError, CourierGatewayError, OrderNotPackedError, UnknownDistrictCourierError } from "../domain/courier.errors";
import {
  FakeAuditLogRepository,
  FakeCourierBookingRepository,
  FakeCourierDistrictDefaultRepository,
  FakeCourierGateway,
  FakeFeatureFlagReader,
  buildCourierConfig,
} from "./testing/fakes";

function setup(flagOverrides: Record<string, boolean> = {}) {
  const orders = new FakeOrderRepository();
  const auditLog = new FakeAuditLogRepository();
  const getOrderForAdmin = new GetOrderForAdmin(orders);
  const dispatchOrder = new DispatchOrder(orders, auditLog);
  const bookings = new FakeCourierBookingRepository();
  const districtDefaults = new FakeCourierDistrictDefaultRepository();
  const pathaoGateway = new FakeCourierGateway();
  const steadfastGateway = new FakeCourierGateway();
  const featureFlags = new FakeFeatureFlagReader(flagOverrides);
  const config = buildCourierConfig();

  const bookCourier = new BookCourier(
    getOrderForAdmin,
    dispatchOrder,
    bookings,
    districtDefaults,
    pathaoGateway,
    steadfastGateway,
    config,
    featureFlags,
    auditLog
  );

  return { orders, auditLog, bookings, districtDefaults, pathaoGateway, steadfastGateway, bookCourier };
}

function seedPackedOrder(orders: FakeOrderRepository, overrides: Parameters<typeof buildOrder>[0] = { id: "o1" }) {
  const order = buildOrder({ status: "packed", district: "Dhaka", totalPoisha: 157000, advancePaidPoisha: 0, ...overrides });
  orders.seed(order, [buildOrderItem({ id: "i1", orderId: order.id })]);
  return order;
}

describe("BookCourier", () => {
  it("test case 1: single successful booking via Pathao stores consignment and dispatches the order", async () => {
    const { orders, bookings, districtDefaults, bookCourier, auditLog } = setup();
    seedPackedOrder(orders);
    await districtDefaults.upsert("Dhaka", "pathao", "staff-1");

    const result = await bookCourier.execute({ orderId: "o1", actorId: "staff-1", now: new Date() });

    expect(result.booking.courier).toBe("pathao");
    expect(result.booking.toProps().consignmentId).toMatch(/FAKE-CONSIGNMENT/);
    expect((await orders.findById("o1"))?.order.status).toBe("dispatched");
    expect((await bookings.findByOrderId("o1"))?.toProps().codAmountPoisha).toBe(157000);
    expect(auditLog.entries.some((e) => e.action === "courier.booking_succeeded")).toBe(true);
  });

  it("test case 2: single successful booking via Steadfast (explicit override) stores consignment and dispatches the order", async () => {
    const { orders, bookCourier } = setup();
    seedPackedOrder(orders);

    const result = await bookCourier.execute({ orderId: "o1", courierOverride: "steadfast", actorId: "staff-1", now: new Date() });

    expect(result.booking.courier).toBe("steadfast");
    expect((await orders.findById("o1"))?.order.status).toBe("dispatched");
  });

  it("#12: COD amount sent to the courier is total minus advance paid, computed server-side", async () => {
    const { orders, pathaoGateway, bookCourier } = setup();
    seedPackedOrder(orders, { id: "o1", totalPoisha: 200000, advancePaidPoisha: 50000 });

    await bookCourier.execute({ orderId: "o1", courierOverride: "pathao", actorId: "staff-1", now: new Date() });

    expect(pathaoGateway.bookCalls[0]?.codAmountPoisha).toBe(150000);
  });

  it("#1: rejects booking an order that is not packed", async () => {
    const { orders, bookCourier } = setup();
    orders.seed(buildOrder({ id: "o1", status: "confirmed" }));

    await expect(bookCourier.execute({ orderId: "o1", courierOverride: "pathao", actorId: "staff-1", now: new Date() })).rejects.toThrow(
      OrderNotPackedError
    );
  });

  it("test case 10: two simultaneous Book clicks on the same order → exactly one booking succeeds, the second is rejected as already booked", async () => {
    const { orders, bookCourier } = setup();
    seedPackedOrder(orders);

    const [first, second] = await Promise.allSettled([
      bookCourier.execute({ orderId: "o1", courierOverride: "pathao", actorId: "staff-1", now: new Date() }),
      bookCourier.execute({ orderId: "o1", courierOverride: "pathao", actorId: "staff-2", now: new Date() }),
    ]);

    const outcomes = [first, second];
    expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    const rejected = outcomes.find((o) => o.status === "rejected");
    expect((rejected as PromiseRejectedResult).reason).toBeInstanceOf(AlreadyBookedError);
  });

  it("sequentially: a second booking attempt after the first fully completed is rejected as ORDER_NOT_PACKED (the order already moved to dispatched)", async () => {
    const { orders, bookCourier } = setup();
    seedPackedOrder(orders);

    await bookCourier.execute({ orderId: "o1", courierOverride: "pathao", actorId: "staff-1", now: new Date() });

    await expect(
      bookCourier.execute({ orderId: "o1", courierOverride: "pathao", actorId: "staff-2", now: new Date() })
    ).rejects.toThrow(OrderNotPackedError);
  });

  it("test case 11: district with no configured default courier rejects booking rather than silently defaulting", async () => {
    const { orders, bookCourier } = setup();
    seedPackedOrder(orders, { id: "o1", district: "Barguna" });

    await expect(bookCourier.execute({ orderId: "o1", actorId: "staff-1", now: new Date() })).rejects.toThrow(
      UnknownDistrictCourierError
    );
  });

  it("feature-flag kill switch: a disabled courier rejects booking without calling the gateway", async () => {
    const { orders, pathaoGateway, bookCourier } = setup({ "courier.pathao_enabled": false });
    seedPackedOrder(orders);

    await expect(
      bookCourier.execute({ orderId: "o1", courierOverride: "pathao", actorId: "staff-1", now: new Date() })
    ).rejects.toThrow(FeatureDisabledDomainError);
    expect(pathaoGateway.bookCalls).toHaveLength(0);
  });

  it("test case 4 (first attempt): a simulated courier API downtime queues the booking for retry instead of losing the request", async () => {
    const { orders, bookings, pathaoGateway, bookCourier } = setup();
    seedPackedOrder(orders);
    pathaoGateway.failNextBookings(1);

    await expect(
      bookCourier.execute({ orderId: "o1", courierOverride: "pathao", actorId: "staff-1", now: new Date() })
    ).rejects.toThrow(CourierGatewayError);

    const booking = await bookings.findByOrderId("o1");
    expect(booking?.toProps().status).toBe("queued_for_retry");
    expect(booking?.toProps().consignmentId).toBeNull();
    expect(booking?.toProps().nextRetryAt).not.toBeNull();
    expect((await orders.findById("o1"))?.order.status).toBe("packed");
  });
});
