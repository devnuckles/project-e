import { describe, expect, it } from "bun:test";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { GetOrderForAdmin } from "./get-order-for-admin";
import { FakeOrderRepository, buildOrder } from "./testing/fakes";

describe("GetOrderForAdmin", () => {
  it("returns the admin-shaped order, including id and cancelledReason", async () => {
    const orders = new FakeOrderRepository();
    orders.seed(buildOrder({ id: "o1", orderNumber: "QE-2026-000001", cancelledReason: null }));
    const useCase = new GetOrderForAdmin(orders);

    const result = await useCase.execute("o1");

    expect(result.id).toBe("o1");
    expect(result.orderNumber).toBe("QE-2026-000001");
    expect(result.cancelledReason).toBeNull();
  });

  it("surfaces cancelledReason when the order was cancelled", async () => {
    const orders = new FakeOrderRepository();
    orders.seed(buildOrder({ id: "o1", status: "cancelled", cancelledReason: "Customer requested cancellation" }));
    const useCase = new GetOrderForAdmin(orders);

    const result = await useCase.execute("o1");

    expect(result.cancelledReason).toBe("Customer requested cancellation");
  });

  it("404s on an unknown order id (test case 11)", async () => {
    const orders = new FakeOrderRepository();
    const useCase = new GetOrderForAdmin(orders);

    await expect(useCase.execute("does-not-exist")).rejects.toThrow(NotFoundDomainError);
  });
});
