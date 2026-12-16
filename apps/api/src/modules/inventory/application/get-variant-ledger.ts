import { Inject, Injectable } from "@nestjs/common";
import type { LedgerPage } from "../domain/ports/stock-ledger.repository";
import type { StockLedgerRepository } from "../domain/ports/stock-ledger.repository";
import { INVENTORY_TOKENS } from "../inventory.tokens";

export interface GetVariantLedgerInput {
  readonly variantId: string;
  readonly page?: number;
  readonly pageSize?: number;
}

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/**
 * specs/stock-reservation.md `GET /admin/stock/:variantId/ledger` —
 * paginated, immutable movement history. Read-only: never mutates
 * `stock_ledger` (spec #10 / acceptance criterion 8's "low-stock... alerts
 * never themselves mutate the ledger" applies equally to this read path).
 */
@Injectable()
export class GetVariantLedger {
  constructor(@Inject(INVENTORY_TOKENS.StockLedgerRepository) private readonly ledger: StockLedgerRepository) {}

  async execute(input: GetVariantLedgerInput): Promise<LedgerPage> {
    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const pageSize =
      input.pageSize && input.pageSize > 0 ? Math.min(Math.floor(input.pageSize), MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE;
    return this.ledger.listByVariant(input.variantId, { page, pageSize });
  }
}
