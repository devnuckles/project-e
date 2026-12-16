import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { ProductRepository } from "../domain/ports/product.repository";

export interface SchedulePublishInput {
  readonly productId: string;
  readonly scheduledPublishAt: Date;
}

/** specs/catalog.md #4. Readiness is only actually checked when the job runs (RunScheduledPublishJob). */
@Injectable()
export class SchedulePublish {
  constructor(@Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository) {}

  async execute(input: SchedulePublishInput): Promise<void> {
    const product = await this.products.findById(input.productId);
    if (!product) {
      throw new NotFoundDomainError("Product not found.");
    }

    await this.products.save(
      product.withUpdated({ status: "scheduled", scheduledPublishAt: input.scheduledPublishAt })
    );
  }
}
