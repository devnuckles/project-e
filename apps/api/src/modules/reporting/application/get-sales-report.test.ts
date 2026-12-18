import { describe, expect, test } from "bun:test";
import { GetSalesReport } from "./get-sales-report";
import { FakeReportingRepository } from "./testing/fakes";

function build(repo = new FakeReportingRepository()) {
  return { useCase: new GetSalesReport(repo), repo };
}

describe("GetSalesReport", () => {
  test("defaults to the trailing 30 days (Dhaka) ending today when from/to are omitted", async () => {
    const { useCase, repo } = build();
    const now = new Date("2026-12-18T10:00:00.000Z");
    const result = await useCase.execute({ groupBy: "day", now });

    expect(result.to).toBe("2026-12-18");
    expect(result.from).toBe("2026-11-19"); // 30 days inclusive, ending 2026-12-18.
    expect(repo.lastSalesFilter?.groupBy).toBe("day");
  });

  test("honours explicit from/to and converts them to a [start, toExclusive) UTC range", async () => {
    const { useCase, repo } = build();
    const result = await useCase.execute({
      groupBy: "category",
      from: "2026-12-01",
      to: "2026-12-05",
      now: new Date("2026-12-18T10:00:00.000Z"),
    });

    expect(result.from).toBe("2026-12-01");
    expect(result.to).toBe("2026-12-05");
    expect(repo.lastSalesFilter?.from.toISOString()).toBe("2026-11-30T18:00:00.000Z");
    // toExclusive is the instant after 2026-12-05 ends (Dhaka) — i.e. 2026-12-06's start.
    expect(repo.lastSalesFilter?.toExclusive.toISOString()).toBe("2026-12-05T18:00:00.000Z");
  });

  test("rejects from > to", async () => {
    const { useCase } = build();
    await expect(
      useCase.execute({ groupBy: "day", from: "2026-12-10", to: "2026-12-01", now: new Date() })
    ).rejects.toThrow();
  });

  test("returns the repository's rows unchanged, including an empty range", async () => {
    const { useCase, repo } = build();
    repo.salesRows = [];
    const result = await useCase.execute({ groupBy: "channel", now: new Date() });
    expect(result.rows).toEqual([]);
  });

  test("passes groupBy through to the repository", async () => {
    const { useCase, repo } = build();
    await useCase.execute({ groupBy: "product", now: new Date() });
    expect(repo.lastSalesFilter?.groupBy).toBe("product");
  });
});
