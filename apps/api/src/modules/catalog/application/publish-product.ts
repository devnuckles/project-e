import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { BrandNameBlockedError, PublishBlockedError } from "../domain/catalog.errors";
import { evaluatePublishReadiness } from "../domain/publish-readiness";
import type { ProductRepository } from "../domain/ports/product.repository";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";
import type { ProductImageRepository } from "../domain/ports/product-image.repository";
import type { BrandNameGuard } from "../domain/ports/brand-name-guard";

export interface PublishProductInput {
  readonly productId: string;
  readonly actorId: string;
}

/** specs/catalog.md #3, #5: every gate check plus the brand-name guard, or a specific rejection. */
@Injectable()
export class PublishProduct {
  constructor(
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository,
    @Inject(CATALOG_TOKENS.ProductVariantRepository) private readonly variants: ProductVariantRepository,
    @Inject(CATALOG_TOKENS.ProductImageRepository) private readonly images: ProductImageRepository,
    @Inject(CATALOG_TOKENS.BrandNameGuard) private readonly brandNameGuard: BrandNameGuard,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: PublishProductInput): Promise<void> {
    const product = await this.products.findById(input.productId);
    if (!product) {
      throw new NotFoundDomainError("Product not found.");
    }

    const [variants, images] = await Promise.all([
      this.variants.listByProductId(product.id),
      this.images.listByProductId(product.id),
    ]);

    const reasons = evaluatePublishReadiness(product, variants, images);
    if (reasons.length > 0) {
      throw new PublishBlockedError(reasons);
    }

    const props = product.toProps();
    const texts = [props.titleBn, props.titleEn, props.descriptionBn, props.descriptionEn]
      .filter((t): t is string => Boolean(t))
      .concat(images.flatMap((i) => [i.toProps().altTextBn, i.toProps().altTextEn].filter((t): t is string => Boolean(t))));

    const brandCheck = await this.brandNameGuard.check(texts);
    if (brandCheck.blocked) {
      throw new BrandNameBlockedError(brandCheck.matchedTerm ?? "unknown");
    }

    await this.products.save(product.withPublished());

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "catalog.product_published",
      entityType: "product",
      entityId: product.id,
      before: { status: props.status },
      after: { status: "published" },
    });
  }
}
