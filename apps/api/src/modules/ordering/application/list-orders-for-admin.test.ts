import { describe, expect, it } from "bun:test";
import { ListOrdersForAdmin } from "./list-orders-for-admin";
import { FakeOrderRepository, buildOrder } from "./testing/fakes";

describe("ListOrdersForAdmin", () => {
  it("returns every order, newest first, when no filter is given (test case 1)", async () => {
    const orders = new FakeOrderRepository();
    orders.seed(buildOrder({ id: "o1", createdAt: new Date("2026-01-01T00:00:00Z") }));
    orders.seed(buildOrder({ id: "o2", createdAt: new Date("2026-01-03T00:00:00Z") }));
    orders.seed(buildOrder({ id: "o3", createdAt: new Date("2026-01-02T00:00:00Z") }));
    const useCase = new ListOrdersForAdmin(orders);

    const result = await useCase.execute({});

    expect(result.map((o) => o.id)).toEqual(["o2", "o3", "o1"]);
  });

  it("filters by status=pending_confirmation sorted oldest first — the confirmation queue (test case 2)", async () => {
    const orders = new FakeOrderRepository();
    orders.seed(
      buildOrder({ id: "o1", status: "pending_confirmation", createdAt: new Date("2026-01-02T00:00:00Z") })
    );
    orders.seed(
      buildOrder({ id: "o2", status: "pending_confirmation", createdAt: new Date("2026-01-01T00:00:00Z") })
    );
    orders.seed(buildOrder({ id: "o3", status: "confirmed", createdAt: new Date("2025-12-31T00:00:00Z") }));
    const useCase = new ListOrdersForAdmin(orders);

    const result = await useCase.execute({ status: "pending_confirmation", sort: "oldest" });

    expect(result.map((o) => o.id)).toEqual(["o2", "o1"]);
  });

  it("searches by order number (test case 3)", async () => {
    const orders = new FakeOrderRepository();
    orders.seed(buildOrder({ id: "o1", orderNumber: "QE-2026-000042" }));
    orders.seed(buildOrder({ id: "o2", orderNumber: "QE-2026-000099" }));
    const useCase = new ListOrdersForAdmin(orders);

    const result = await useCase.execute({ search: "000042" });

    expect(result.map((o) => o.id)).toEqual(["o1"]);
  });

  it("searches by customer phone (test case 3)", async () => {
    const orders = new FakeOrderRepository();
    orders.seed(buildOrder({ id: "o1", customerPhone: "+8801711111111" }));
    orders.seed(buildOrder({ id: "o2", customerPhone: "+8801722222222" }));
    const useCase = new ListOrdersForAdmin(orders);

    const result = await useCase.execute({ search: "1711111111" });

    expect(result.map((o) => o.id)).toEqual(["o1"]);
  });

  it("searches by customer name, case-insensitively (test case 3)", async () => {
    const orders = new FakeOrderRepository();
    orders.seed(buildOrder({ id: "o1", customerName: "Fatima Rahman" }));
    orders.seed(buildOrder({ id: "o2", customerName: "Nusrat Jahan" }));
    const useCase = new ListOrdersForAdmin(orders);

    const result = await useCase.execute({ search: "fatima" });

    expect(result.map((o) => o.id)).toEqual(["o1"]);
  });

  it("returns an empty list when search matches nothing", async () => {
    const orders = new FakeOrderRepository();
    orders.seed(buildOrder({ id: "o1", customerName: "Fatima Rahman" }));
    const useCase = new ListOrdersForAdmin(orders);

    const result = await useCase.execute({ search: "no-such-customer" });

    expect(result).toEqual([]);
  });

  it("filters by source", async () => {
    const orders = new FakeOrderRepository();
    orders.seed(buildOrder({ id: "o1", source: "website" }));
    orders.seed(buildOrder({ id: "o2", source: "whatsapp" }));
    const useCase = new ListOrdersForAdmin(orders);

    const result = await useCase.execute({ source: "whatsapp" });

    expect(result.map((o) => o.id)).toEqual(["o2"]);
  });
});
