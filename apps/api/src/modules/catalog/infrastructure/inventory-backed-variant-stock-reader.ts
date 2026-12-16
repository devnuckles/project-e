import { Injectable } from "@nestjs/common";
import { GetVariantStock } from "../../inventory/application/get-variant-stock";
import type { VariantStockReader } from "../domain/ports/variant-stock-reader";

/**
 * Real adapter, replacing the UnknownVariantStockReader stand-in now that
 * Inventory (specs/stock-reservation.md) exists. Delegates to Inventory's
 * GetVariantStock, which is exported from InventoryModule for exactly this
 * kind of cross-context read (see inventory.module.ts's docblock).
 */
@Injectable()
export class InventoryBackedVariantStockReader implements VariantStockReader {
  constructor(private readonly getVariantStock: GetVariantStock) {}

  async getAvailable(variantId: string): Promise<number | null> {
    const stock = await this.getVariantStock.execute(variantId);
    return stock?.available ?? null;
  }

  async getAvailableBulk(variantIds: readonly string[]): Promise<ReadonlyMap<string, number | null>> {
    const stocks = await this.getVariantStock.executeBulk(variantIds);
    return new Map(variantIds.map((id) => [id, stocks.get(id)?.available ?? null]));
  }

  async getReserved(variantId: string): Promise<number | null> {
    const stock = await this.getVariantStock.execute(variantId);
    return stock?.reserved ?? null;
  }
}
