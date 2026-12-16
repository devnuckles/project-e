import { Injectable } from "@nestjs/common";
import type { VariantStockReader } from "../domain/ports/variant-stock-reader";

/**
 * Stand-in until Inventory (specs/stock-reservation.md) exists — see the
 * port's docblock. Always reports "unknown", never a faked number.
 */
@Injectable()
export class UnknownVariantStockReader implements VariantStockReader {
  async getAvailable(): Promise<number | null> {
    return null;
  }

  async getAvailableBulk(variantIds: readonly string[]): Promise<ReadonlyMap<string, number | null>> {
    return new Map(variantIds.map((id) => [id, null]));
  }
}
