import { Inject, Injectable } from "@nestjs/common";
import type { VariantStock } from "../domain/variant-stock.entity";
import type { VariantStockRepository } from "../domain/ports/variant-stock.repository";
import { INVENTORY_TOKENS } from "../inventory.tokens";

export interface VariantAvailability {
  readonly variantId: string;
  readonly onHand: number;
  readonly reserved: number;
  readonly available: number;
}

/**
 * specs/stock-reservation.md #10 — a plain read of the fast-path table,
 * never the ledger; this never writes. Deliberately shaped like Catalog's
 * `VariantStockReader` port (single + bulk, keyed by variantId) so that a
 * future adapter implementing that port by delegating to this use case is
 * a thin wrapper, not a redesign — wiring that swap in is left to a human
 * (see inventory.module.ts's docblock).
 */
@Injectable()
export class GetVariantStock {
  constructor(
    @Inject(INVENTORY_TOKENS.VariantStockRepository) private readonly variantStock: VariantStockRepository
  ) {}

  async execute(variantId: string): Promise<VariantAvailability | null> {
    const stock = await this.variantStock.findById(variantId);
    return stock ? toAvailability(stock) : null;
  }

  async executeBulk(variantIds: readonly string[]): Promise<ReadonlyMap<string, VariantAvailability>> {
    const stocks = await this.variantStock.findByIds(variantIds);
    const result = new Map<string, VariantAvailability>();
    for (const [variantId, stock] of stocks) {
      result.set(variantId, toAvailability(stock));
    }
    return result;
  }
}

function toAvailability(stock: VariantStock): VariantAvailability {
  return { variantId: stock.variantId, onHand: stock.onHand, reserved: stock.reserved, available: stock.available };
}
