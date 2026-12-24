import { Module, type Provider } from "@nestjs/common";
import type { Pool } from "pg";
import { LoggingMediaStorage } from "../catalog/infrastructure/logging-media-storage";
import { IdentityModule } from "../identity/identity.module";
import { PG_POOL } from "../shared/infrastructure/pg-pool.provider";
import { CreateBanner } from "./application/create-banner";
import { DeleteBanner } from "./application/delete-banner";
import { GetHomeLayout } from "./application/get-home-layout";
import { ListActiveBanners } from "./application/list-active-banners";
import { ListBannersForAdmin } from "./application/list-banners-for-admin";
import { ReorderBanners } from "./application/reorder-banners";
import { UpdateBanner } from "./application/update-banner";
import { UpdateHomeLayout } from "./application/update-home-layout";
import { UploadBannerMedia } from "./application/upload-banner-media";
import { CONTENT_TOKENS } from "./content.tokens";
import { PgBannerRepository } from "./infrastructure/pg-banner.repository";
import { PgHomeLayoutRepository } from "./infrastructure/pg-home-layout.repository";
import { ContentAdminController } from "./interface/content-admin.controller";
import { ContentController } from "./interface/content.controller";

const bannerRepositoryProvider: Provider = {
  provide: CONTENT_TOKENS.BannerRepository,
  useFactory: (pool: Pool) => new PgBannerRepository(pool),
  inject: [PG_POOL],
};

const homeLayoutRepositoryProvider: Provider = {
  provide: CONTENT_TOKENS.HomeLayoutRepository,
  useFactory: (pool: Pool) => new PgHomeLayoutRepository(pool),
  inject: [PG_POOL],
};

/**
 * Content/Merchandising bounded context (specs/merchandising.md #6-#10):
 * admin-managed home-page banners with a schedule, plus home-page section
 * layout control (specs/home-layout.md) as a sibling feature in the same
 * module/controllers. Imports `IdentityModule` for `JwtAuthGuard`/
 * `RolesGuard`, required by `ContentAdminController` or the app fails to
 * boot with an `UnknownDependenciesException` — same precedent as
 * `CourierModule`/`FeatureFlagsModule`. Banner image upload reuses
 * Catalog's existing `MediaStorage` port/stand-in rather than adding a
 * second one (specs/merchandising.md #8) — this module only stores the
 * resulting URL — it imports the adapter *class* directly, not
 * CatalogModule itself, so this module stays independent of Catalog's DI
 * graph (no accidental coupling to its other providers/exports).
 */
@Module({
  imports: [IdentityModule],
  controllers: [ContentAdminController, ContentController],
  providers: [
    bannerRepositoryProvider,
    homeLayoutRepositoryProvider,
    { provide: CONTENT_TOKENS.MediaStorage, useClass: LoggingMediaStorage },
    CreateBanner,
    UpdateBanner,
    DeleteBanner,
    ReorderBanners,
    ListBannersForAdmin,
    ListActiveBanners,
    UploadBannerMedia,
    GetHomeLayout,
    UpdateHomeLayout,
  ],
})
export class ContentModule {}
