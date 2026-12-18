import { describe, expect, it } from "bun:test";
import { RecordCourierWebhookHint } from "./record-courier-webhook-hint";
import { FakeCourierBookingRepository, FakeCourierWebhookEventRepository, buildCourierBooking } from "./testing/fakes";

function setup() {
  const webhookEvents = new FakeCourierWebhookEventRepository();
  const bookings = new FakeCourierBookingRepository();
  const useCase = new RecordCourierWebhookHint(webhookEvents, bookings);
  return { webhookEvents, bookings, useCase };
}

describe("RecordCourierWebhookHint", () => {
  it("test case 7: a received webhook never changes order status by itself — it only creates a dashboard hint", async () => {
    const { bookings, useCase } = setup();
    bookings.seed(buildCourierBooking({ id: "b1", orderId: "o1", consignmentId: "CONS-1", status: "booked" }));

    const result = await useCase.execute({
      courier: "steadfast",
      eventIdOrHash: "evt-1",
      consignmentId: "CONS-1",
      payload: { status: "delivered" },
      now: new Date(),
    });

    expect(result.duplicate).toBe(false);
    expect(result.unknownConsignment).toBe(false);
    // The booking's own stored status must be untouched by the webhook.
    expect((await bookings.findByOrderId("o1"))?.status).toBe("booked");
  });

  it("test case 9: a duplicate webhook delivery is deduped and processed only once", async () => {
    const { webhookEvents, useCase } = setup();
    const input = {
      courier: "steadfast" as const,
      eventIdOrHash: "evt-1",
      consignmentId: null,
      payload: { status: "delivered" },
      now: new Date(),
    };

    const first = await useCase.execute(input);
    const second = await useCase.execute(input);

    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(webhookEvents.all).toHaveLength(1);
  });

  it("Edge cases: webhook references an unknown consignment_id → logged and ignored", async () => {
    const { useCase } = setup();
    const result = await useCase.execute({
      courier: "pathao",
      eventIdOrHash: "evt-unknown",
      consignmentId: "CONS-DOES-NOT-EXIST",
      payload: {},
      now: new Date(),
    });

    expect(result.unknownConsignment).toBe(true);
  });
});
