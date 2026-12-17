import { Injectable, Logger } from "@nestjs/common";
import type { PhoneBlocklist } from "../domain/ports/phone-blocklist";

/**
 * Deliberate stand-in, same honest-placeholder role as Catalog's
 * `InventoryBackedVariantStockReader` lineage and Identity's
 * `LoggingSmsGateway`: the real phone blocklist is owned by a future
 * Customers feature that doesn't exist yet (specs/checkout.md #10: "the
 * real blocklist is owned by the future Customers feature; checkout only
 * triggers the check and attaches the flag"). This adapter always answers
 * "not blocked" — it never fabricates a block, which would be the more
 * dangerous failure direction (silently rejecting legitimate customers) —
 * and logs a warning once per call so this gap is visible in server logs
 * until a real blocklist store is wired in.
 */
@Injectable()
export class NeverBlockedPhoneBlocklist implements PhoneBlocklist {
  private readonly logger = new Logger(NeverBlockedPhoneBlocklist.name);

  async isBlocked(): Promise<boolean> {
    this.logger.debug("Phone blocklist not configured — no future Customers-owned blocklist to check yet.");
    return false;
  }
}
