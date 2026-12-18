import { Module, type Provider } from "@nestjs/common";
import type { Pool } from "pg";
import { CatalogModule } from "../catalog/catalog.module";
import { IdentityModule } from "../identity/identity.module";
import { PG_POOL } from "../shared/infrastructure/pg-pool.provider";
import { CreateCoupon } from "./application/create-coupon";
import { ListCoupons } from "./application/list-coupons";
import { UpdateCoupon } from "./application/update-coupon";
import { ValidateCoupon } from "./application/validate-coupon";
import { COUPONS_TOKENS } from "./coupons.tokens";
import { PgCouponRepository } from "./infrastructure/pg-coupon.repository";
import { CouponsAdminController } from "./interface/coupons-admin.controller";

const couponRepositoryProvider: Provider = {
  provide: COUPONS_TOKENS.CouponRepository,
  useFactory: (pool: Pool) => new PgCouponRepository(pool),
  inject: [PG_POOL],
};

/**
 * Coupons bounded context (specs/coupons.md). Imports `CatalogModule` for
 * the scope_ids existence check (Create/UpdateCoupon — one-directional,
 * Catalog never imports Coupons) and `IdentityModule` for
 * `JwtAuthGuard`/`RolesGuard` (required by any module whose controllers use
 * them, same precedent as every other admin-settings module in this
 * codebase).
 *
 * Deliberately exports only `ValidateCoupon` — the read-only check
 * `GetCheckoutQuote` calls in-process. `PlaceOrder`'s own atomic redemption
 * does **not** go through a Nest-injected `RedeemCoupon` use case; see
 * `CouponRedemptionPort`'s docblock (ordering/domain/ports/
 * ordering-unit-of-work.ts) for the judgment call on why Ordering's own
 * `PgOrderingUnitOfWork` instead constructs `PgCouponRepository` (exported
 * as a plain class from `./infrastructure/pg-coupon.repository`, not
 * through this module's DI container) bound to its own transaction's
 * client — a Nest-singleton `RedeemCoupon` use case has no way to
 * participate in a transaction it didn't open, so the repository-level
 * primitive is the one that actually fits this codebase's existing
 * transaction architecture (same shape as `tx.orders.insert`/
 * `tx.orderNumbers.nextOrderNumber` in place-order.ts).
 *
 * `OrderingModule` imports this module (one-directional: Coupons has no
 * dependency back on Ordering, so no `forwardRef` is needed anywhere in
 * this wiring).
 */
@Module({
  imports: [IdentityModule, CatalogModule],
  controllers: [CouponsAdminController],
  providers: [couponRepositoryProvider, ValidateCoupon, CreateCoupon, UpdateCoupon, ListCoupons],
  exports: [ValidateCoupon],
})
export class CouponsModule {}
