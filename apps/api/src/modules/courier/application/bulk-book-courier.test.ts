import { describe, expect, it } from "bun:test";
import { DispatchOrder } from "../../ordering/application/dispatch-order";
import { GetOrderForAdmin } from "../../ordering/application/get-order-for-admin";
import { FakeOrderRepository, buildOrder, buildOrderItem } from "../../ordering/application/testing/fakes";
import { BookCourier } from "./book-courier";
import { BulkBookCourier } from "./bulk-book-courier";
import {
  FakeAuditLogRepository,
  FakeCourierBookingRepository,
  FakeCourierDistrictDefaultRepository,
  FakeCourierGateway,
  FakeFeatureFlagReader,
  buildCourierConfig,
} from "./testing/fakes";

function setup() {
  const orders = new FakeOrderRepository();
  const auditLog = new FakeAuditLogRepository();
  const getOrderForAdmin = new GetOrderForAdmin(orders);
  const dispatchOrder = new DispatchOrder(orders, auditLog);
  const bookings = new FakeCourierBookingRepository();
  const districtDefaults = new FakeCourierDistrictDefaultRepository();
  const pathaoGateway = new FakeCourierGateway();
  const steadfastGateway = new FakeCourierGateway();
  const featureFlags = new FakeFeatureFlagReader();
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
  const bulkBookCourier = new BulkBookCourier(bookCourier);

  return { orders, bookings, districtDefaults, pathaoGateway, bulkBookCourier };
}

describe("BulkBookCourier", () => {
  it("test case 3: bulk booking of 3 orders where 1 fails at the courier → 2 succeed and dispatch, 1 stays packed with a visible error", async () => {
    const { orders, districtDefaults, pathaoGateway, bulkBookCourier } = setup();
    await districtDefaults.upsert("Dhaka", "pathao", "staff-1");
    for (const id of ["o1", "o2", "o3"]) {
      const order = buildOrder({ id, status: "packed", district: "Dhaka" });
      orders.seed(order, [buildOrderItem({ id: `${id}-item`, orderId: id })]);
    }
    // Fail only order o2's booking call — deterministic regardless of concurrency ordering.
    const originalBook = pathaoGateway.book.bind(pathaoGateway);
    pathaoGateway.book = async (input) => {
      if (input.orderId === "o2") throw new Error("courier rejected this parcel");
      return originalBook(input);
    };

    const results = await bulkBookCourier.execute({ orderIds: ["o1", "o2", "o3"], actorId: "staff-1", now: new Date() });

    expect(results).toHaveLength(3);
    const succeeded = results.filter((r) => r.success);
    const failed = results.filter((r) => !r.success);
    expect(succeeded).toHaveLength(2);
    expect(failed).toHaveLength(1);
    expect(failed[0]?.error).toBeTruthy();

    for (const r of succeeded) {
      expect((await orders.findById(r.orderId))?.order.status).toBe("dispatched");
    }
    for (const r of failed) {
      expect((await orders.findById(r.orderId))?.order.status).toBe("packed");
    }
  });

  it("never throws for the whole batch when every order fails", async () => {
    const { orders, bulkBookCourier } = setup();
    // No district default configured and no override → every order rejects with UNKNOWN_DISTRICT_COURIER.
    orders.seed(buildOrder({ id: "o1", status: "packed", district: "Barguna" }));
    orders.seed(buildOrder({ id: "o2", status: "packed", district: "Barguna" }));

    const results = await bulkBookCourier.execute({ orderIds: ["o1", "o2"], actorId: "staff-1", now: new Date() });

    expect(results.every((r) => !r.success)).toBe(true);
  });
});
