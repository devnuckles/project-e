import { Module, type Provider } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Pool } from "pg";
import { CatalogModule } from "../catalog/catalog.module";
import { FeatureFlagsModule } from "../feature-flags/feature-flags.module";
import { IdentityModule } from "../identity/identity.module";
import { InventoryModule } from "../inventory/inventory.module";
import { PG_POOL } from "../shared/infrastructure/pg-pool.provider";
import { CancelOrder } from "./application/cancel-order";
import { ConfirmOrder } from "./application/confirm-order";
import { ConfirmationTimeoutWorker } from "./application/confirmation-timeout-worker";
import { DispatchOrder } from "./application/dispatch-order";
import { GetCheckoutQuote } from "./application/get-checkout-quote";
import { GetOrderForAdmin } from "./application/get-order-for-admin";
import { GetOrderForTracking } from "./application/get-order-for-tracking";
import { InitPaymentSession } from "./application/init-payment-session";
import { ListOrdersForAdmin } from "./application/list-orders-for-admin";
import type { OrderingConfig } from "./application/ordering-config";
import { PlaceOrder } from "./application/place-order";
import { ProcessPaymentWebhook } from "./application/process-payment-webhook";
import { NeverBlockedPhoneBlocklist } from "./infrastructure/never-blocked-phone-blocklist";
import { PgDeliveryZoneRepository } from "./infrastructure/pg-delivery-zone.repository";
import { PgOrderRepository } from "./infrastructure/pg-order.repository";
import { PgOrderingUnitOfWork } from "./infrastructure/pg-ordering-unit-of-work";
import { UnverifiedPaymentGateway } from "./infrastructure/unverified-payment-gateway";
import { CheckoutController } from "./interface/checkout.controller";
import { OrdersAdminController } from "./interface/orders-admin.controller";
import { OrdersController } from "./interface/orders.controller";
import { PaymentsController } from "./interface/payments.controller";
import { ORDERING_TOKENS } from "./ordering.tokens";

const orderingConfigProvider: Provider = {
  provide: ORDERING_TOKENS.Config,
  inject: [ConfigService],
  useFactory: (config: ConfigService): OrderingConfig => ({
    confirmationTimeoutHours: Number(config.get("CHECKOUT_CONFIRMATION_TIMEOUT_HOURS", "24")),
    duplicateOrderWindowMinutes: Number(config.get("CHECKOUT_DUPLICATE_WINDOW_MINUTES", "30")),
    highValueThresholdPoisha: Number(config.get("CHECKOUT_HIGH_VALUE_THRESHOLD_POISHA", "500000")),
    incompleteAddressMinLength: Number(config.get("CHECKOUT_INCOMPLETE_ADDRESS_MIN_LENGTH", "10")),
    maxQuantityPerLine: Number(config.get("CHECKOUT_MAX_QTY_PER_LINE", "20")),
    checkoutRateLimit: {
      perIp: {
        max: Number(config.get("CHECKOUT_RATE_LIMIT_MAX_ATTEMPTS", "10")),
        windowSeconds: Number(config.get("CHECKOUT_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
      },
      perPhone: {
        max: Number(config.get("CHECKOUT_RATE_LIMIT_MAX_ATTEMPTS", "10")),
        windowSeconds: Number(config.get("CHECKOUT_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
      },
    },
    quoteRateLimit: {
      perIp: {
        max: Number(config.get("CHECKOUT_QUOTE_RATE_LIMIT_MAX_ATTEMPTS", "30")),
        windowSeconds: Number(config.get("CHECKOUT_QUOTE_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
      },
    },
    trackingRateLimit: {
      perIp: {
        max: Number(config.get("ORDER_TRACKING_RATE_LIMIT_MAX_ATTEMPTS", "20")),
        windowSeconds: Number(config.get("ORDER_TRACKING_RATE_LIMIT_WINDOW_MINUTES", "15")) * 60,
      },
    },
  }),
};

const orderRepositoryProvider: Provider = {
  provide: ORDERING_TOKENS.OrderRepository,
  useFactory: (pool: Pool) => new PgOrderRepository(pool),
  inject: [PG_POOL],
};

/**
 * Ordering bounded context (specs/checkout.md, plus
 * specs/stock-reservation.md #7's confirmation-timeout worker — see
 * confirmation-timeout-worker.ts's docblock for why it's not wired to any
 * scheduler here). Imports InventoryModule (ReserveStock/ReleaseStock —
 * stock mechanics are never duplicated here) and CatalogModule
 * (GetVariantForOrder — price/identity/status are always recomputed
 * server-side, never trusted from the client).
 *
 * `PhoneBlocklist` and `PaymentGateway` are deliberate stand-ins (see their
 * adapters' docblocks) — swapping in a real blocklist store or a real
 * SSLCommerz integration later is a one-line change in this provider list,
 * same pattern Identity used for `LoggingSmsGateway` and Catalog for
 * `LoggingMediaStorage`.
 *
 * `PlaceOrder`/`ConfirmOrder`/`CancelOrder`/`ConfirmationTimeoutWorker` stay
 * exported too, in case a future bounded context (e.g. the AI sales agent)
 * needs to call them in-process — the admin order-management surface
 * (specs/order-management.md) already lives in this same module, via
 * `OrdersAdminController`/`ListOrdersForAdmin`/`GetOrderForAdmin` below,
 * the same pattern `InventoryModule` established for
 * `ReserveStock`/`ReleaseStock`/etc.
 *
 * `DispatchOrder` and `GetOrderForAdmin` are exported too, for
 * specs/courier-booking.md's Courier module: a successful courier booking
 * is the dispatch event (`DispatchOrder`'s own docblock), and `BookCourier`
 * needs `GetOrderForAdmin` to read status/total/advance-paid/address before
 * booking.
 */
@Module({
  imports: [InventoryModule, CatalogModule, IdentityModule, FeatureFlagsModule],
  controllers: [CheckoutController, OrdersController, PaymentsController, OrdersAdminController],
  providers: [
    orderingConfigProvider,
    orderRepositoryProvider,
    { provide: ORDERING_TOKENS.DeliveryZoneRepository, useClass: PgDeliveryZoneRepository },
    { provide: ORDERING_TOKENS.OrderingUnitOfWork, useClass: PgOrderingUnitOfWork },
    { provide: ORDERING_TOKENS.PhoneBlocklist, useClass: NeverBlockedPhoneBlocklist },
    { provide: ORDERING_TOKENS.PaymentGateway, useClass: UnverifiedPaymentGateway },
    PlaceOrder,
    ConfirmOrder,
    CancelOrder,
    DispatchOrder,
    ConfirmationTimeoutWorker,
    GetCheckoutQuote,
    GetOrderForTracking,
    InitPaymentSession,
    ProcessPaymentWebhook,
    ListOrdersForAdmin,
    GetOrderForAdmin,
  ],
  exports: [PlaceOrder, ConfirmOrder, CancelOrder, DispatchOrder, ConfirmationTimeoutWorker, GetOrderForAdmin],
})
export class OrderingModule {}
