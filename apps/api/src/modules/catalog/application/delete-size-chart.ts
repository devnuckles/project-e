import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { SizeChartInUseError } from "../domain/catalog.errors";
import type { ProductRepository } from "../domain/ports/product.repository";
import type { SizeChartRepository } from "../domain/ports/size-chart.repository";

export interface DeleteSizeChartInput {
  readonly sizeChartId: string;
}

/** specs/catalog.md Edge cases: a chart can only be deleted once nothing references it. */
@Injectable()
export class DeleteSizeChart {
  constructor(
    @Inject(CATALOG_TOKENS.SizeChartRepository) private readonly sizeCharts: SizeChartRepository,
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository
  ) {}

  async execute(input: DeleteSizeChartInput): Promise<void> {
    const chart = await this.sizeCharts.findById(input.sizeChartId);
    if (!chart) {
      throw new NotFoundDomainError("Size chart not found.");
    }

    const referencingCount = await this.products.countReferencingSizeChart(input.sizeChartId);
    if (referencingCount > 0) {
      throw new SizeChartInUseError(referencingCount);
    }

    await this.sizeCharts.delete(input.sizeChartId);
  }
}
