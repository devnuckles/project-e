import { describe, expect, it } from "bun:test";
import { DeleteSizeChart } from "./delete-size-chart";
import { SizeChartInUseError } from "../domain/catalog.errors";
import { FakeProductRepository, FakeSizeChartRepository, buildProduct } from "./testing/fakes";
import { SizeChart } from "../domain/size-chart.entity";

function buildChart(id: string): SizeChart {
  return new SizeChart({ id, name: "Style A", measurements: [], modelHeightCm: 170, modelSizeWorn: "M" });
}

describe("DeleteSizeChart", () => {
  it("rejects deleting a chart still linked to a product (test case 9)", async () => {
    const sizeCharts = new FakeSizeChartRepository();
    const products = new FakeProductRepository();
    sizeCharts.seed(buildChart("chart-1"));
    products.seed(buildProduct({ id: "p1", sizeChartId: "chart-1", status: "published" }));
    const del = new DeleteSizeChart(sizeCharts, products);

    await expect(del.execute({ sizeChartId: "chart-1" })).rejects.toThrow(SizeChartInUseError);
  });

  it("deletes a chart nothing references", async () => {
    const sizeCharts = new FakeSizeChartRepository();
    const products = new FakeProductRepository();
    sizeCharts.seed(buildChart("chart-1"));
    const del = new DeleteSizeChart(sizeCharts, products);

    await del.execute({ sizeChartId: "chart-1" });

    expect(await sizeCharts.findById("chart-1")).toBeNull();
  });
});
