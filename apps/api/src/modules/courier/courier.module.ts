import { Module, type Provider } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Pool } from "pg";
import { FeatureFlagsModule } from "../feature-flags/feature-flags.module";
import { IdentityModule } from "../identity/identity.module";
import { OrderingModule } from "../ordering/ordering.module";
import { PG_POOL } from "../shared/infrastructure/pg-pool.provider";
import { BookCourier } from "./application/book-courier";
import { BulkBookCourier } from "./application/bulk-book-courier";
import type { CourierConfig } from "./application/courier-config";
import { GenerateCourierLabel } from "./application/generate-courier-label";
import { GetCourierBookingForOrder } from "./application/get-courier-booking-for-order";
import { ListCourierDistrictDefaults } from "./application/list-courier-district-defaults";
import { RecordCourierWebhookHint } from "./application/record-courier-webhook-hint";
import { RefreshCourierStatus } from "./application/refresh-courier-status";
import { RetryFailedCourierBookings } from "./application/retry-failed-courier-bookings";
import { RetryManualCourierBooking } from "./application/retry-manual-courier-booking";
import { SetCourierDistrictDefault } from "./application/set-courier-district-default";
import { COURIER_TOKENS } from "./courier.tokens";
import { LoggingPathaoGateway } from "./infrastructure/logging-pathao-gateway";
import { LoggingSteadfastGateway } from "./infrastructure/logging-steadfast-gateway";
import { PdfkitLabelGenerator } from "./infrastructure/pdfkit-label-generator";
import { PgCourierBookingRepository } from "./infrastructure/pg-courier-booking.repository";
import { PgCourierDistrictDefaultRepository } from "./infrastructure/pg-courier-district-default.repository";
import { PgCourierWebhookEventRepository } from "./infrastructure/pg-courier-webhook-event.repository";
import { CourierAdminController } from "./interface/courier-admin.controller";
import { CourierDistrictDefaultsController } from "./interface/courier-district-defaults.controller";
import { CourierWebhooksController } from "./interface/courier-webhooks.controller";

const courierConfigProvider: Provider = {
  provide: COURIER_TOKENS.Config,
  inject: [ConfigService],
  useFactory: (config: ConfigService): CourierConfig => ({
    pickupStoreName: config.get("COURIER_PICKUP_STORE_NAME", "Queen's Export"),
    pickupAddressLine: config.get("COURIER_PICKUP_ADDRESS_LINE", "Store address not yet configured in Settings"),
    pickupPhone: config.get("COURIER_PICKUP_PHONE", "+8800000000000"),
    defaultItemWeightGrams: Number(config.get("COURIER_DEFAULT_ITEM_WEIGHT_GRAMS", "400")),
    retryBackoffMinutes: [1, 5, 15, 60],
    maxRetryAttempts: 4,
  }),
};

const bookingRepositoryProvider: Provider = {
  provide: COURIER_TOKENS.BookingRepository,
  useFactory: (pool: Pool) => new PgCourierBookingRepository(pool),
  inject: [PG_POOL],
};

const webhookEventRepositoryProvider: Provider = {
  provide: COURIER_TOKENS.WebhookEventRepository,
  useFactory: (pool: Pool) => new PgCourierWebhookEventRepository(pool),
  inject: [PG_POOL],
};

const districtDefaultRepositoryProvider: Provider = {
  provide: COURIER_TOKENS.DistrictDefaultRepository,
  useFactory: (pool: Pool) => new PgCourierDistrictDefaultRepository(pool),
  inject: [PG_POOL],
};

/**
 * specs/courier-booking.md. Imports `OrderingModule` for the exported
 * `DispatchOrder`/`GetOrderForAdmin` use cases (a successful booking is the
 * dispatch event; booking needs the order's status/total/advance-paid/
 * address), `FeatureFlagsModule` for the per-courier kill switch, and
 * `IdentityModule` for `JwtAuthGuard`/`RolesGuard` (required by any module
 * whose controllers use them, or the app fails to boot with an
 * `UnknownDependenciesException` — see CourierAdminController/
 * CourierDistrictDefaultsController).
 *
 * `LoggingPathaoGateway`/`LoggingSteadfastGateway` are the stand-in
 * adapters until real credentials exist — swapping one in for a real HTTP
 * client is a one-line change here, same precedent as
 * `UnverifiedPaymentGateway`/`LoggingSmsGateway`.
 */
@Module({
  imports: [OrderingModule, FeatureFlagsModule, IdentityModule],
  controllers: [CourierAdminController, CourierDistrictDefaultsController, CourierWebhooksController],
  providers: [
    courierConfigProvider,
    bookingRepositoryProvider,
    webhookEventRepositoryProvider,
    districtDefaultRepositoryProvider,
    { provide: COURIER_TOKENS.PathaoGateway, useClass: LoggingPathaoGateway },
    { provide: COURIER_TOKENS.SteadfastGateway, useClass: LoggingSteadfastGateway },
    { provide: COURIER_TOKENS.LabelGenerator, useClass: PdfkitLabelGenerator },
    BookCourier,
    BulkBookCourier,
    RefreshCourierStatus,
    RetryFailedCourierBookings,
    RetryManualCourierBooking,
    RecordCourierWebhookHint,
    GenerateCourierLabel,
    GetCourierBookingForOrder,
    SetCourierDistrictDefault,
    ListCourierDistrictDefaults,
  ],
  exports: [RetryFailedCourierBookings],
})
export class CourierModule {}
