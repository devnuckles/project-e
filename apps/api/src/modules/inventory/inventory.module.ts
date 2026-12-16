import { Module, type Provider } from "@nestjs/common";
import type { Pool } from "pg";
import { IdentityModule } from "../identity/identity.module";
import { PG_POOL } from "../shared/infrastructure/pg-pool.provider";
import { AdjustStock } from "./application/adjust-stock";
import { DeductStock } from "./application/deduct-stock";
import { GetVariantLedger } from "./application/get-variant-ledger";
import { GetVariantStock } from "./application/get-variant-stock";
import { ReleaseStock } from "./application/release-stock";
import { ReserveStock } from "./application/reserve-stock";
import { PgInventoryUnitOfWork } from "./infrastructure/pg-inventory-unit-of-work";
import { PgStockLedgerRepository } from "./infrastructure/pg-stock-ledger.repository";
import { PgVariantIdentityReader } from "./infrastructure/pg-variant-identity-reader";
import { PgVariantStockRepository } from "./infrastructure/pg-variant-stock.repository";
import { INVENTORY_TOKENS } from "./inventory.tokens";
import { InventoryAdminController } from "./interface/inventory-admin.controller";

const variantStockRepositoryProvider: Provider = {
  provide: INVENTORY_TOKENS.VariantStockRepository,
  useFactory: (pool: Pool) => new PgVariantStockRepository(pool),
  inject: [PG_POOL],
};

const stockLedgerRepositoryProvider: Provider = {
  provide: INVENTORY_TOKENS.StockLedgerRepository,
  useFactory: (pool: Pool) => new PgStockLedgerRepository(pool),
  inject: [PG_POOL],
};

/**
 * Inventory bounded context (specs/stock-reservation.md).
 *
 * `ReserveStock`/`ReleaseStock`/`DeductStock`/`AdjustStock` are exported so
 * a future Checkout/Orders module (not yet built) can import
 * InventoryModule and call them in-process — spec #12 requires every order
 * source to call the exact same functions, and this is how that's wired:
 * no REST surface for them, no channel-specific copy (see
 * InventoryAdminController's docblock for why they're absent from the
 * controller).
 *
 * `GetVariantStock`'s shape mirrors Catalog's `VariantStockReader` port
 * (domain/ports/variant-stock-reader.ts in Catalog) exactly — single
 * variantId -> available, and a bulk form — specifically so that replacing
 * Catalog's `UnknownVariantStockReader` stand-in with a real adapter that
 * delegates to this module's `GetVariantStock` is a thin wrapper later,
 * not a redesign. That wiring (adding a Catalog-side adapter and swapping
 * CatalogModule's provider) is intentionally NOT done here — it's a
 * follow-up a human does once this module has been reviewed, per this
 * module's build brief.
 *
 * `PgVariantStockRepository`/`PgStockLedgerRepository` are bound to the
 * bare pool here (for the read-only query use cases); the write use cases
 * never use these pool-bound instances directly — they go through
 * `InventoryUnitOfWork.run()`, which constructs its own transaction-scoped
 * instances bound to a `PoolClient` for the duration of one transaction.
 */
@Module({
  imports: [IdentityModule],
  controllers: [InventoryAdminController],
  providers: [
    variantStockRepositoryProvider,
    stockLedgerRepositoryProvider,
    { provide: INVENTORY_TOKENS.InventoryUnitOfWork, useClass: PgInventoryUnitOfWork },
    { provide: INVENTORY_TOKENS.VariantIdentityReader, useClass: PgVariantIdentityReader },
    ReserveStock,
    ReleaseStock,
    DeductStock,
    AdjustStock,
    GetVariantStock,
    GetVariantLedger,
  ],
  exports: [ReserveStock, ReleaseStock, DeductStock, AdjustStock, GetVariantStock, GetVariantLedger],
})
export class InventoryModule {}
