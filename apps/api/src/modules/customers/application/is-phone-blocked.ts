import { Inject, Injectable } from "@nestjs/common";
import { CUSTOMERS_TOKENS } from "../customers.tokens";
import type { BlocklistedPhoneRepository } from "../domain/ports/blocklisted-phone.repository";

/**
 * The cross-context read Ordering's `PhoneBlocklist` port delegates to (see
 * ordering/infrastructure/customers-backed-phone-blocklist.ts), exported
 * from `CustomersModule` for exactly this, same pattern Inventory's
 * `GetVariantStock` established for Catalog's `InventoryBackedVariantStockReader`.
 * Expects a phone already normalized to +8801XXXXXXXXX — Ordering's own
 * `normalizeBangladeshiPhone` already runs before this is called, so this
 * does not re-normalize (an unrecognisable phone just never matches a row).
 */
@Injectable()
export class IsPhoneBlocked {
  constructor(
    @Inject(CUSTOMERS_TOKENS.BlocklistedPhoneRepository) private readonly blocklist: BlocklistedPhoneRepository
  ) {}

  execute(phone: string): Promise<boolean> {
    return this.blocklist.isBlocked(phone);
  }
}
