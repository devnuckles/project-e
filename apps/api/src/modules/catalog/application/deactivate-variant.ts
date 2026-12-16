import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";

export interface DeactivateVariantInput {
  readonly variantId: string;
}

/**
 * specs/catalog.md #13: blocked while the variant has open reservations.
 * Enforcement is deferred: reservations are owned by Inventory
 * (specs/stock-reservation.md), which doesn't exist yet, and
 * VariantStockReader only answers "available stock", not "open reservation
 * count". Judgment call: fail open (allow deactivation) until Inventory
 * ships a port that can actually answer this, rather than block every
 * deactivation forever on a check that today has no real data. Wire
 * VariantHasOpenReservationsError in here once that port exists.
 */
@Injectable()
export class DeactivateVariant {
  constructor(@Inject(CATALOG_TOKENS.ProductVariantRepository) private readonly variants: ProductVariantRepository) {}

  async execute(input: DeactivateVariantInput): Promise<void> {
    const variant = await this.variants.findById(input.variantId);
    if (!variant) {
      throw new NotFoundDomainError("Variant not found.");
    }

    await this.variants.save(variant.withDeactivated());
  }
}
