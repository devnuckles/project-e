import { Module } from "@nestjs/common";
import { IdentityModule } from "../identity/identity.module";
import { AddBlocklistedPhone } from "./application/add-blocklisted-phone";
import { IsPhoneBlocked } from "./application/is-phone-blocked";
import { ListBlocklistedPhones } from "./application/list-blocklisted-phones";
import { RemoveBlocklistedPhone } from "./application/remove-blocklisted-phone";
import { CUSTOMERS_TOKENS } from "./customers.tokens";
import { PgBlocklistedPhoneRepository } from "./infrastructure/pg-blocklisted-phone.repository";
import { BlocklistAdminController } from "./interface/blocklist-admin.controller";

/**
 * Customers bounded context (PRD "Customers" requirements). Starts with just
 * the R1-required phone blocklist — the real store behind Ordering's
 * `PhoneBlocklist` port, replacing the `NeverBlockedPhoneBlocklist` stand-in
 * (see ordering/infrastructure/customers-backed-phone-blocklist.ts).
 * `IsPhoneBlocked` is exported for exactly that cross-context read, same
 * pattern Inventory's `GetVariantStock` established for Catalog. The fuller
 * "customer record" (orders, spend, addresses, notes, tags) from the PRD's
 * Customers section is out of scope here — this module is deliberately
 * scoped to the one explicitly R1-tagged, named-launch-risk item.
 */
@Module({
  imports: [IdentityModule],
  controllers: [BlocklistAdminController],
  providers: [
    { provide: CUSTOMERS_TOKENS.BlocklistedPhoneRepository, useClass: PgBlocklistedPhoneRepository },
    ListBlocklistedPhones,
    AddBlocklistedPhone,
    RemoveBlocklistedPhone,
    IsPhoneBlocked,
  ],
  exports: [IsPhoneBlocked],
})
export class CustomersModule {}
