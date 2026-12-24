import { Injectable } from "@nestjs/common";
import { IsPhoneBlocked } from "../../customers/application/is-phone-blocked";
import type { PhoneBlocklist } from "../domain/ports/phone-blocklist";

/**
 * Real adapter, replacing the `NeverBlockedPhoneBlocklist` stand-in now that
 * Customers (PRD "Customers → Blocklist") exists. Delegates to Customers'
 * `IsPhoneBlocked`, exported from `CustomersModule` for exactly this kind of
 * cross-context read — same pattern Catalog's
 * `InventoryBackedVariantStockReader` established for Inventory.
 */
@Injectable()
export class CustomersBackedPhoneBlocklist implements PhoneBlocklist {
  constructor(private readonly isPhoneBlocked: IsPhoneBlocked) {}

  isBlocked(phone: string): Promise<boolean> {
    return this.isPhoneBlocked.execute(phone);
  }
}
