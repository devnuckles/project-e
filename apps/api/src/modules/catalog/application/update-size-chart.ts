import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { SizeChart } from "../domain/size-chart.entity";
import type { SizeMeasurementRow } from "../domain/catalog.types";
import type { SizeChartRepository } from "../domain/ports/size-chart.repository";

export interface UpdateSizeChartInput {
  readonly sizeChartId: string;
  readonly name?: string;
  readonly measurements?: readonly SizeMeasurementRow[];
  readonly modelHeightCm?: number;
  readonly modelSizeWorn?: string;
}

/** specs/catalog.md #7: editing a chart updates every product that links to it, no per-product copy. */
@Injectable()
export class UpdateSizeChart {
  constructor(@Inject(CATALOG_TOKENS.SizeChartRepository) private readonly sizeCharts: SizeChartRepository) {}

  async execute(input: UpdateSizeChartInput): Promise<void> {
    const chart = await this.sizeCharts.findById(input.sizeChartId);
    if (!chart) {
      throw new NotFoundDomainError("Size chart not found.");
    }

    const props = chart.toProps();
    await this.sizeCharts.save(
      new SizeChart({
        ...props,
        name: input.name ?? props.name,
        measurements: input.measurements ?? props.measurements,
        modelHeightCm: input.modelHeightCm ?? props.modelHeightCm,
        modelSizeWorn: input.modelSizeWorn ?? props.modelSizeWorn,
      })
    );
  }
}
