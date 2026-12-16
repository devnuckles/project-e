import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { VariantHasOpenReservationsError } from "../domain/catalog.errors";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";
import type { VariantStockReader } from "../domain/ports/variant-stock-reader";

export interface DeactivateVariantInput {
  readonly variantId: string;
}

/**
 * specs/catalog.md #13: blocked while the variant has open reservations.
 * Now that Inventory (specs/stock-reservation.md) is wired in via
 * InventoryBackedVariantStockReader, this enforces the real check. When
 * VariantStockReader reports `null` (unknown — e.g. the variant has no
 * stock row yet, such as one never touched by any order), this still fails
 * open rather than blocking deactivation on a check with no real data for
 * that variant, per the original judgment call; it only fails closed once
 * a concrete reserved count is known.
 */
@Injectable()
export class DeactivateVariant {
  constructor(
    @Inject(CATALOG_TOKENS.ProductVariantRepository) private readonly variants: ProductVariantRepository,
    @Inject(CATALOG_TOKENS.VariantStockReader) private readonly stock: VariantStockReader
  ) {}

  async execute(input: DeactivateVariantInput): Promise<void> {
    const variant = await this.variants.findById(input.variantId);
    if (!variant) {
      throw new NotFoundDomainError("Variant not found.");
    }

    const reserved = await this.stock.getReserved(input.variantId);
    if (reserved !== null && reserved > 0) {
      throw new VariantHasOpenReservationsError(reserved);
    }

    await this.variants.save(variant.withDeactivated());
  }
}
