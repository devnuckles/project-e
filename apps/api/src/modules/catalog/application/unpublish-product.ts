import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { ProductRepository } from "../domain/ports/product.repository";

export interface UnpublishProductInput {
  readonly productId: string;
  readonly actorId: string;
}

/** specs/catalog.md #9's escape hatch: unpublish, edit, republish. */
@Injectable()
export class UnpublishProduct {
  constructor(
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: UnpublishProductInput): Promise<void> {
    const product = await this.products.findById(input.productId);
    if (!product) {
      throw new NotFoundDomainError("Product not found.");
    }

    await this.products.save(product.withUnpublished());

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "catalog.product_unpublished",
      entityType: "product",
      entityId: product.id,
      before: { status: product.status },
      after: { status: "draft" },
    });
  }
}
