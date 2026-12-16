import { describe, expect, it } from "bun:test";
import { CreateSizeChart } from "./create-size-chart";
import { UpdateSizeChart } from "./update-size-chart";
import { FakeSizeChartRepository } from "./testing/fakes";

const row = { size: "M", waistCm: 70, hipCm: 95, riseCm: 25, inseamCm: 75, thighCm: 55, lengthCm: 100 };

describe("Size chart use cases", () => {
  it("creates a chart", async () => {
    const sizeCharts = new FakeSizeChartRepository();
    const create = new CreateSizeChart(sizeCharts);

    const chart = await create.execute({ name: "Style A", measurements: [row], modelHeightCm: 170, modelSizeWorn: "M" });

    expect(await sizeCharts.findById(chart.id)).not.toBeNull();
  });

  it("updates a chart in place — every linked product sees the change (specs/catalog.md #7)", async () => {
    const sizeCharts = new FakeSizeChartRepository();
    const create = new CreateSizeChart(sizeCharts);
    const chart = await create.execute({ name: "Style A", measurements: [row], modelHeightCm: 170, modelSizeWorn: "M" });
    const update = new UpdateSizeChart(sizeCharts);

    await update.execute({ sizeChartId: chart.id, modelHeightCm: 172 });

    expect((await sizeCharts.findById(chart.id))?.toProps().modelHeightCm).toBe(172);
  });
});
