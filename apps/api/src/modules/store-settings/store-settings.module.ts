import { Module, type Provider } from "@nestjs/common";
import type { Pool } from "pg";
import { LoggingMediaStorage } from "../catalog/infrastructure/logging-media-storage";
import { IdentityModule } from "../identity/identity.module";
import { PG_POOL } from "../shared/infrastructure/pg-pool.provider";
import { ClearPaymentCredential } from "./application/clear-payment-credential";
import { GetPublicStoreSettings } from "./application/get-public-store-settings";
import { GetStoreSettings } from "./application/get-store-settings";
import { ListMessageTemplates } from "./application/list-message-templates";
import { ListPaymentCredentials } from "./application/list-payment-credentials";
import { SetMessageTemplate } from "./application/set-message-template";
import { SetPaymentCredential } from "./application/set-payment-credential";
import { GetTrackingSettings } from "./application/get-tracking-settings";
import { UpdateTrackingSettings } from "./application/update-tracking-settings";
import { UpdateStoreSettings } from "./application/update-store-settings";
import { UploadStoreLogo } from "./application/upload-store-logo";
import { CREDENTIAL_REGISTRY } from "./domain/credential-registry";
import { MESSAGE_TEMPLATE_REGISTRY } from "./domain/message-template-registry";
import { AesCredentialEncryptionService } from "./infrastructure/aes-credential-encryption.service";
import { PgCredentialRepository } from "./infrastructure/pg-credential.repository";
import { PgMessageTemplateRepository } from "./infrastructure/pg-message-template.repository";
import { PgStoreSettingsRepository } from "./infrastructure/pg-store-settings.repository";
import { PgTrackingSettingsRepository } from "./infrastructure/pg-tracking-settings.repository";
import { MessageTemplatesController } from "./interface/message-templates.controller";
import { PaymentCredentialsController } from "./interface/payment-credentials.controller";
import { PublicStoreSettingsController } from "./interface/public-store-settings.controller";
import { StoreSettingsController } from "./interface/store-settings.controller";
import { TrackingSettingsController } from "./interface/tracking-settings.controller";
import { STORE_SETTINGS_TOKENS } from "./store-settings.tokens";

const storeSettingsRepositoryProvider: Provider = {
  provide: STORE_SETTINGS_TOKENS.StoreSettingsRepository,
  useFactory: (pool: Pool) => new PgStoreSettingsRepository(pool),
  inject: [PG_POOL],
};

const credentialRepositoryProvider: Provider = {
  provide: STORE_SETTINGS_TOKENS.CredentialRepository,
  useFactory: (pool: Pool) => new PgCredentialRepository(pool),
  inject: [PG_POOL],
};

const messageTemplateRepositoryProvider: Provider = {
  provide: STORE_SETTINGS_TOKENS.MessageTemplateRepository,
  useFactory: (pool: Pool) => new PgMessageTemplateRepository(pool),
  inject: [PG_POOL],
};

const trackingSettingsRepositoryProvider: Provider = {
  provide: STORE_SETTINGS_TOKENS.TrackingSettingsRepository,
  useFactory: (pool: Pool) => new PgTrackingSettingsRepository(pool),
  inject: [PG_POOL],
};

/**
 * specs/store-settings.md. One module, five controllers split by
 * permission level (store/legal + message templates + tracking:
 * Owner/Manager; payment/courier credentials: Owner only; the public
 * store-settings read: no auth at all) — same shape as CourierModule's own
 * CourierAdminController/CourierDistrictDefaultsController split.
 *
 * Imports `IdentityModule` for `JwtAuthGuard`/`RolesGuard`, required by
 * every controller here — forgetting it fails the app at boot with an
 * `UnknownDependenciesException` (see CourierModule's own docblock for this
 * exact precedent, first caught the same way).
 *
 * The logo upload reuses Catalog's `MediaStorage` port/stand-in verbatim —
 * `LoggingMediaStorage` has no constructor dependencies of its own, so it's
 * bound directly here under this module's own token rather than importing
 * the whole CatalogModule (which doesn't export CATALOG_TOKENS.MediaStorage
 * today) for one stateless class.
 */
@Module({
  imports: [IdentityModule],
  controllers: [
    StoreSettingsController,
    PaymentCredentialsController,
    MessageTemplatesController,
    TrackingSettingsController,
    PublicStoreSettingsController,
  ],
  providers: [
    storeSettingsRepositoryProvider,
    credentialRepositoryProvider,
    messageTemplateRepositoryProvider,
    trackingSettingsRepositoryProvider,
    { provide: STORE_SETTINGS_TOKENS.MediaStorage, useClass: LoggingMediaStorage },
    { provide: STORE_SETTINGS_TOKENS.CredentialRegistry, useValue: CREDENTIAL_REGISTRY },
    { provide: STORE_SETTINGS_TOKENS.MessageTemplateRegistry, useValue: MESSAGE_TEMPLATE_REGISTRY },
    { provide: STORE_SETTINGS_TOKENS.CredentialEncryption, useClass: AesCredentialEncryptionService },
    GetStoreSettings,
    GetPublicStoreSettings,
    UpdateStoreSettings,
    UploadStoreLogo,
    ListPaymentCredentials,
    SetPaymentCredential,
    ClearPaymentCredential,
    ListMessageTemplates,
    SetMessageTemplate,
    GetTrackingSettings,
    UpdateTrackingSettings,
  ],
  // `MessageTemplateRepository` and `GetStoreSettings` are exported so
  // Ordering's `NotifyOrderEvent` can look up a saved order-lifecycle
  // template and the store's display name in-process — the token export
  // mirrors `FeatureFlagsModule`'s `FEATURE_FLAGS_TOKENS.Reader`, the class
  // export mirrors `CouponsModule`'s `ValidateCoupon`.
  exports: [STORE_SETTINGS_TOKENS.MessageTemplateRepository, GetStoreSettings],
})
export class StoreSettingsModule {}
