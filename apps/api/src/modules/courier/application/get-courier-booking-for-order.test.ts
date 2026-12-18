import { describe, expect, it } from "bun:test";
import { GetCourierBookingForOrder } from "./get-courier-booking-for-order";
import { FakeCourierBookingRepository, buildCourierBooking } from "./testing/fakes";

describe("GetCourierBookingForOrder", () => {
  it("returns the stored booking for an order without calling any gateway", async () => {
    const bookings = new FakeCourierBookingRepository();
    bookings.seed(buildCourierBooking({ id: "b1", orderId: "o1" }));
    const useCase = new GetCourierBookingForOrder(bookings);

    const result = await useCase.execute("o1");

    expect(result?.id).toBe("b1");
  });

  it("returns null when the order has no booking yet", async () => {
    const bookings = new FakeCourierBookingRepository();
    const useCase = new GetCourierBookingForOrder(bookings);

    expect(await useCase.execute("no-such-order")).toBeNull();
  });
});
