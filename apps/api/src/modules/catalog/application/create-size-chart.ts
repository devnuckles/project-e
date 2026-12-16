import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { SizeChart } from "../domain/size-chart.entity";
import type { SizeMeasurementRow } from "../domain/catalog.types";
import type { SizeChartRepository } from "../domain/ports/size-chart.repository";

export interface CreateSizeChartInput {
  readonly name: string;
  readonly measurements: readonly SizeMeasurementRow[];
  readonly modelHeightCm: number;
  readonly modelSizeWorn: string;
}

/** specs/catalog.md #7. */
@Injectable()
export class CreateSizeChart {
  constructor(@Inject(CATALOG_TOKENS.SizeChartRepository) private readonly sizeCharts: SizeChartRepository) {}

  async execute(input: CreateSizeChartInput): Promise<SizeChart> {
    const chart = new SizeChart({
      id: randomUUID(),
      name: input.name,
      measurements: input.measurements,
      modelHeightCm: input.modelHeightCm,
      modelSizeWorn: input.modelSizeWorn,
    });

    await this.sizeCharts.create(chart);
    return chart;
  }
}
