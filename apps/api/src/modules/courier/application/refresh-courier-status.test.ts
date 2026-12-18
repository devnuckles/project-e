import { describe, expect, it } from "bun:test";
import { RefreshCourierStatus } from "./refresh-courier-status";
import { BookingNotFoundError, CourierGatewayError } from "../domain/courier.errors";
import { FakeAuditLogRepository, FakeCourierBookingRepository, FakeCourierGateway, buildCourierBooking } from "./testing/fakes";

function setup() {
  const bookings = new FakeCourierBookingRepository();
  const pathaoGateway = new FakeCourierGateway();
  const steadfastGateway = new FakeCourierGateway();
  const auditLog = new FakeAuditLogRepository();
  const refresh = new RefreshCourierStatus(bookings, pathaoGateway, steadfastGateway, auditLog);
  return { bookings, pathaoGateway, steadfastGateway, auditLog, refresh };
}

describe("RefreshCourierStatus", () => {
  it("test case 6: updates the order's stored status and timeline from the courier's tracking endpoint", async () => {
    const { bookings, auditLog, refresh } = setup();
    bookings.seed(buildCourierBooking({ id: "b1", orderId: "o1", courier: "pathao", status: "booked", statusCheckedAt: null }));

    const result = await refresh.execute({ orderId: "o1", actorId: "staff-1", now: new Date() });

    expect(result.booking.status).toBe("in_transit");
    expect(result.booking.toProps().statusCheckedAt).not.toBeNull();
    expect(auditLog.entries.some((e) => e.action === "courier.status_refreshed")).toBe(true);
  });

  it("Edge cases: a failed refresh never overwrites good data with null/unknown", async () => {
    const { bookings, pathaoGateway, refresh } = setup();
    bookings.seed(buildCourierBooking({ id: "b1", orderId: "o1", courier: "pathao", status: "in_transit" }));
    pathaoGateway.failRefreshStatus(true);

    await expect(refresh.execute({ orderId: "o1", actorId: "staff-1", now: new Date() })).rejects.toThrow(CourierGatewayError);

    const booking = await bookings.findByOrderId("o1");
    expect(booking?.status).toBe("in_transit");
    expect(booking?.toProps().statusCheckedAt).toBeNull();
  });

  it("throws BookingNotFoundError when the order has no courier booking yet", async () => {
    const { refresh } = setup();
    await expect(refresh.execute({ orderId: "no-booking", actorId: "staff-1", now: new Date() })).rejects.toThrow(
      BookingNotFoundError
    );
  });
});
