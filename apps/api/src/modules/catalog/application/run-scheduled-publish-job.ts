import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { evaluatePublishReadiness } from "../domain/publish-readiness";
import type { ProductRepository } from "../domain/ports/product.repository";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";
import type { ProductImageRepository } from "../domain/ports/product-image.repository";
import type { BrandNameGuard } from "../domain/ports/brand-name-guard";

export interface ScheduledPublishResult {
  readonly productId: string;
  readonly published: boolean;
  readonly reasons: readonly string[];
}

/**
 * specs/catalog.md #4: re-checks #3 and #5 at publish time, same as
 * PublishProduct's gate, but on a batch and never throwing — a product that
 * now fails stays draft and is flagged, the rest of the batch still runs.
 */
@Injectable()
export class RunScheduledPublishJob {
  constructor(
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository,
    @Inject(CATALOG_TOKENS.ProductVariantRepository) private readonly variants: ProductVariantRepository,
    @Inject(CATALOG_TOKENS.ProductImageRepository) private readonly images: ProductImageRepository,
    @Inject(CATALOG_TOKENS.BrandNameGuard) private readonly brandNameGuard: BrandNameGuard,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(now: Date = new Date()): Promise<readonly ScheduledPublishResult[]> {
    const due = await this.products.listDueForScheduledPublish(now);
    const results: ScheduledPublishResult[] = [];

    for (const product of due) {
      const [variants, images] = await Promise.all([
        this.variants.listByProductId(product.id),
        this.images.listByProductId(product.id),
      ]);

      const reasons = [...evaluatePublishReadiness(product, variants, images)];
      if (reasons.length === 0) {
        const props = product.toProps();
        const texts = [props.titleBn, props.titleEn, props.descriptionBn, props.descriptionEn]
          .filter((t): t is string => Boolean(t))
          .concat(
            images.flatMap((i) => [i.toProps().altTextBn, i.toProps().altTextEn].filter((t): t is string => Boolean(t)))
          );
        const brandCheck = await this.brandNameGuard.check(texts);
        if (brandCheck.blocked) {
          reasons.push(`blocked brand term matched: "${brandCheck.matchedTerm ?? "unknown"}"`);
        }
      }

      if (reasons.length === 0) {
        await this.products.save(product.withPublished());
        await this.auditLog.record({
          actorType: "system",
          actorId: null,
          action: "catalog.product_published",
          entityType: "product",
          entityId: product.id,
          before: { status: "scheduled" },
          after: { status: "published" },
        });
        results.push({ productId: product.id, published: true, reasons: [] });
      } else {
        await this.products.save(product.withScheduledPublishFailed());
        await this.auditLog.record({
          actorType: "system",
          actorId: null,
          action: "catalog.product_publish_blocked",
          entityType: "product",
          entityId: product.id,
          before: { status: "scheduled" },
          after: { status: "draft", reasons },
        });
        results.push({ productId: product.id, published: false, reasons });
      }
    }

    return results;
  }
}
