import { Module } from "@nestjs/common";
import { IdentityModule } from "../identity/identity.module";
import { InventoryModule } from "../inventory/inventory.module";
import { AddBlockedBrandTerm } from "./application/add-blocked-brand-term";
import { AddProductImage } from "./application/add-product-image";
import { CreateProduct } from "./application/create-product";
import { CreateSizeChart } from "./application/create-size-chart";
import { CreateVariant } from "./application/create-variant";
import { DeactivateVariant } from "./application/deactivate-variant";
import { DeleteSizeChart } from "./application/delete-size-chart";
import { GetProductForAdmin } from "./application/get-product-for-admin";
import { GetProductForStorefront } from "./application/get-product-for-storefront";
import { GetVariantForOrder } from "./application/get-variant-for-order";
import { ListBlockedBrandTerms } from "./application/list-blocked-brand-terms";
import { ListCategories } from "./application/list-categories";
import { ListProductsForAdmin } from "./application/list-products-for-admin";
import { ListProductsForStorefront } from "./application/list-products-for-storefront";
import { PublishProduct } from "./application/publish-product";
import { RemoveBlockedBrandTerm } from "./application/remove-blocked-brand-term";
import { RemoveProductImage } from "./application/remove-product-image";
import { ReorderProductImages } from "./application/reorder-product-images";
import { RunScheduledPublishJob } from "./application/run-scheduled-publish-job";
import { SchedulePublish } from "./application/schedule-publish";
import { UnpublishProduct } from "./application/unpublish-product";
import { UpdateProduct } from "./application/update-product";
import { UpdateSizeChart } from "./application/update-size-chart";
import { UpdateVariant } from "./application/update-variant";
import { CATALOG_TOKENS } from "./catalog.tokens";
import { DbBrandNameGuard } from "./infrastructure/db-brand-name-guard";
import { LoggingMediaStorage } from "./infrastructure/logging-media-storage";
import { PgBlockedBrandTermRepository } from "./infrastructure/pg-blocked-brand-term.repository";
import { PgCategoryRepository } from "./infrastructure/pg-category.repository";
import { PgProductImageRepository } from "./infrastructure/pg-product-image.repository";
import { PgProductRepository } from "./infrastructure/pg-product.repository";
import { PgProductVariantRepository } from "./infrastructure/pg-product-variant.repository";
import { PgSizeChartRepository } from "./infrastructure/pg-size-chart.repository";
import { InventoryBackedVariantStockReader } from "./infrastructure/inventory-backed-variant-stock-reader";
import { CatalogAdminController } from "./interface/catalog-admin.controller";
import { CatalogController } from "./interface/catalog.controller";

/**
 * Catalog bounded context (specs/catalog.md). Ports are bound to adapters
 * here only — MediaStorage is still a deliberate stand-in (see its port
 * docblock); swapping in a real Backblaze B2/Cloudflare R2 adapter later is
 * a one-line change in this provider list, same pattern Identity used for
 * LoggingSmsGateway. VariantStockReader is now Inventory-backed (Inventory
 * ships in the same release as this wiring) via InventoryBackedVariantStockReader.
 *
 * `GetVariantForOrder` is exported for the Ordering module to call
 * in-process (no REST) — see its own docblock for why it exists and why
 * it's an application use case rather than a cross-context repository port.
 */
@Module({
  imports: [IdentityModule, InventoryModule],
  controllers: [CatalogAdminController, CatalogController],
  providers: [
    { provide: CATALOG_TOKENS.ProductRepository, useClass: PgProductRepository },
    { provide: CATALOG_TOKENS.ProductVariantRepository, useClass: PgProductVariantRepository },
    { provide: CATALOG_TOKENS.ProductImageRepository, useClass: PgProductImageRepository },
    { provide: CATALOG_TOKENS.CategoryRepository, useClass: PgCategoryRepository },
    { provide: CATALOG_TOKENS.SizeChartRepository, useClass: PgSizeChartRepository },
    { provide: CATALOG_TOKENS.BlockedBrandTermRepository, useClass: PgBlockedBrandTermRepository },
    { provide: CATALOG_TOKENS.BrandNameGuard, useClass: DbBrandNameGuard },
    { provide: CATALOG_TOKENS.MediaStorage, useClass: LoggingMediaStorage },
    { provide: CATALOG_TOKENS.VariantStockReader, useClass: InventoryBackedVariantStockReader },
    CreateProduct,
    UpdateProduct,
    GetProductForAdmin,
    GetProductForStorefront,
    GetVariantForOrder,
    ListProductsForAdmin,
    ListProductsForStorefront,
    ListCategories,
    PublishProduct,
    UnpublishProduct,
    SchedulePublish,
    RunScheduledPublishJob,
    CreateVariant,
    UpdateVariant,
    DeactivateVariant,
    AddProductImage,
    ReorderProductImages,
    RemoveProductImage,
    CreateSizeChart,
    UpdateSizeChart,
    DeleteSizeChart,
    AddBlockedBrandTerm,
    RemoveBlockedBrandTerm,
    ListBlockedBrandTerms,
  ],
  exports: [RunScheduledPublishJob, GetVariantForOrder],
})
export class CatalogModule {}
