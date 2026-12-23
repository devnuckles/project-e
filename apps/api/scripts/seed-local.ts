import "reflect-metadata";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { authenticator } from "otplib";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../src/app.module";
import { CreateStaffAccount } from "../src/modules/identity/application/create-staff-account";
import { EnrollTotp } from "../src/modules/identity/application/enroll-totp";
import { ConfirmTotpEnrollment } from "../src/modules/identity/application/confirm-totp-enrollment";
import { IDENTITY_TOKENS } from "../src/modules/identity/identity.tokens";
import type { StaffAccountRepository } from "../src/modules/identity/domain/ports/staff-account.repository";
import { ListCategories } from "../src/modules/catalog/application/list-categories";
import { CreateProduct } from "../src/modules/catalog/application/create-product";
import { CreateVariant } from "../src/modules/catalog/application/create-variant";
import { AddProductImage } from "../src/modules/catalog/application/add-product-image";
import { PublishProduct } from "../src/modules/catalog/application/publish-product";
import { CATALOG_TOKENS } from "../src/modules/catalog/catalog.tokens";
import type { ProductRepository } from "../src/modules/catalog/domain/ports/product.repository";
import type { ProductVariantRepository } from "../src/modules/catalog/domain/ports/product-variant.repository";
import { AdjustStock } from "../src/modules/inventory/application/adjust-stock";
import { GetVariantStock } from "../src/modules/inventory/application/get-variant-stock";
import { UpsertDeliveryZone } from "../src/modules/ordering/application/upsert-delivery-zone";
import { ORDERING_TOKENS } from "../src/modules/ordering/ordering.tokens";
import type { DeliveryZoneRepository } from "../src/modules/ordering/domain/ports/delivery-zone.repository";
import { CreateCoupon } from "../src/modules/coupons/application/create-coupon";
import { COUPONS_TOKENS } from "../src/modules/coupons/coupons.tokens";
import type { CouponRepository } from "../src/modules/coupons/domain/ports/coupon.repository";

/**
 * Seeds a known-good local dev dataset through the real application
 * use-cases (not raw SQL) so every domain invariant (password hashing,
 * TOTP encryption, publish-readiness, stock ledger, audit log) is exercised
 * the same way it is in production. Meant to run once against a FRESH
 * local/dockerized Postgres (see docker-compose.dev.yml) — re-running
 * against the same db reuses existing rows where it safely can, but is not
 * guaranteed idempotent for every field (this is dev-only seed data, not a
 * migration).
 *
 * Run with (from repo root, after `docker compose -f docker-compose.dev.yml up -d`):
 *   DATABASE_URL=postgresql://qe_dev:dev_local_only_password@localhost:5433/queens_export_dev \
 *     bun run apps/api/scripts/seed-local.ts
 *
 * -----------------------------------------------------------------------
 * SEEDED CREDENTIALS (local dev only — never use these values anywhere
 * real):
 *   Owner email:    owner@queensexport.local
 *   Owner password: DevOwner#2026Local
 *   Owner TOTP:     generated fresh on every run by the real EnrollTotp
 *                   use-case (otplib can't accept a caller-supplied
 *                   secret), then captured here and written to
 *                   apps/api/.seed-output.json (gitignored) as
 *                   `ownerTotpSecret` — a Playwright test should read that
 *                   file and call otplib's `authenticator.generate(secret)`
 *                   to compute a valid 6-digit code at run time instead of
 *                   hardcoding one. See docs/local-dev-seed.md.
 *   Product:        slug "seed-navy-wide-leg-jeans", variant size M,
 *                    price 1500.00 BDT (150000 poisha), 20 in stock.
 *   Delivery zone:   Dhaka / Dhanmondi, fixed charge 60.00 BDT, COD enabled.
 *   Coupon:          code "SEEDWELCOME10", 10% off, no minimum order.
 * -----------------------------------------------------------------------
 */

const OWNER_EMAIL = "owner@queensexport.local";
const OWNER_PASSWORD = "DevOwner#2026Local";
const PRODUCT_SLUG = "seed-navy-wide-leg-jeans";
const VARIANT_SKU = "SEED-NAVY-WIDE-LEG-M";
const COUPON_CODE = "SEEDWELCOME10";
const DELIVERY_DISTRICT = "Dhaka";
const DELIVERY_THANA = "Dhanmondi";

// Minimal valid PNG signature — passes the real magic-byte check in
// src/modules/shared/domain/media-validation.ts without a real image file.
const FAKE_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ["error", "warn"] });

  try {
    // ---- 1. Owner staff account + real, verified TOTP enrollment ----
    const staffAccounts = app.get<StaffAccountRepository>(IDENTITY_TOKENS.StaffAccountRepository);
    let owner = await staffAccounts.findByIdentifier(OWNER_EMAIL);
    if (!owner) {
      owner = await app.get(CreateStaffAccount).execute({
        email: OWNER_EMAIL,
        phone: null,
        role: "owner",
        temporaryPassword: OWNER_PASSWORD,
        actorId: "seed-local",
      });
      console.log(`Created owner staff account ${owner.id}`);
    } else {
      console.log(`Reusing existing owner staff account ${owner.id}`);
    }

    // otplib generates the secret internally (no injection point), so every
    // run re-enrolls to capture a fresh, known-good secret rather than
    // trying to guess/reuse one from a previous run.
    const { otpauthUri } = await app.get(EnrollTotp).execute({
      staffAccountId: owner.id,
      accountLabel: OWNER_EMAIL,
    });
    const totpSecret = new URL(otpauthUri).searchParams.get("secret");
    if (!totpSecret) {
      throw new Error("EnrollTotp did not return a secret in its otpauth URI.");
    }
    const code = authenticator.generate(totpSecret);
    await app.get(ConfirmTotpEnrollment).execute({ staffAccountId: owner.id, code });
    console.log(`Owner TOTP enrolled and confirmed (secret captured for the test runner).`);

    // ---- 2. Published product with a purchasable variant ----
    const products = app.get<ProductRepository>(CATALOG_TOKENS.ProductRepository);
    let product = await products.findBySlug(PRODUCT_SLUG);
    if (!product) {
      const categories = await app.get(ListCategories).execute();
      const category = categories.find((c) => c.slug === "jeans") ?? categories[0];
      if (!category) {
        throw new Error("No categories found — run `bun run migrate` first (categories are migration-seeded).");
      }
      product = await app.get(CreateProduct).execute({
        slug: PRODUCT_SLUG,
        categoryId: category.id,
        titleBn: "নেভি ওয়াইড-লেগ জিন্স",
        titleEn: "Navy Wide-Leg Jeans",
        descriptionBn: "স্থানীয় ডেভ সিডের জন্য নমুনা বিবরণ।",
        descriptionEn: "Seed product for local dev and E2E tests.",
      });
      console.log(`Created product ${product.id} (${PRODUCT_SLUG})`);
    } else {
      console.log(`Reusing existing product ${product.id} (${PRODUCT_SLUG})`);
    }

    const variants = app.get<ProductVariantRepository>(CATALOG_TOKENS.ProductVariantRepository);
    let variant = await variants.findBySku(VARIANT_SKU);
    if (!variant) {
      variant = await app.get(CreateVariant).execute({
        productId: product.id,
        sku: VARIANT_SKU,
        size: "M",
        colour: "Navy",
        pricePoisha: 150_000, // 1500.00 BDT
      });
      console.log(`Created variant ${variant.id} (${VARIANT_SKU})`);
    } else {
      console.log(`Reusing existing variant ${variant.id} (${VARIANT_SKU})`);
    }

    if (product.status !== "published") {
      await app.get(AddProductImage).execute({
        productId: product.id,
        media: { filename: "seed.png", mimeType: "image/png", data: FAKE_PNG },
        altTextBn: "ছবি",
        altTextEn: "Seed product photo",
      });
      await app.get(PublishProduct).execute({ productId: product.id, actorId: owner.id });
      console.log(`Published product ${product.id}`);
    } else {
      console.log(`Product ${product.id} already published`);
    }

    const existingStock = await app.get(GetVariantStock).execute(variant.id);
    const desiredAvailable = 20;
    const currentAvailable = existingStock?.available ?? 0;
    if (currentAvailable < desiredAvailable) {
      const stock = await app.get(AdjustStock).execute({
        variantId: variant.id,
        delta: desiredAvailable - currentAvailable,
        reason: "other",
        note: "Local dev seed (seed-local.ts)",
        actorId: owner.id,
      });
      console.log(`Variant ${variant.id} stock: ${stock.onHand} on hand, ${stock.reserved} reserved`);
    } else {
      console.log(`Variant ${variant.id} already has ${currentAvailable} available — skipping stock top-up`);
    }

    // ---- 3. Active delivery zone ----
    const deliveryZones = app.get<DeliveryZoneRepository>(ORDERING_TOKENS.DeliveryZoneRepository);
    let zone = await deliveryZones.findByDistrictThana(DELIVERY_DISTRICT, DELIVERY_THANA);
    if (!zone) {
      zone = await app.get(UpsertDeliveryZone).create({
        district: DELIVERY_DISTRICT,
        thana: DELIVERY_THANA,
        zoneName: "Dhaka Metro (seed)",
        chargeType: "fixed",
        deliveryChargePoisha: 6_000, // 60.00 BDT
        perKgBasePoisha: null,
        perKgRatePoisha: null,
        codEnabled: true,
        advanceRequired: false,
        actorId: owner.id,
      });
      console.log(`Created delivery zone ${zone.id} (${DELIVERY_DISTRICT}/${DELIVERY_THANA})`);
    } else {
      console.log(`Reusing existing delivery zone ${zone.id} (${DELIVERY_DISTRICT}/${DELIVERY_THANA})`);
    }

    // ---- 4. Active coupon ----
    const coupons = app.get<CouponRepository>(COUPONS_TOKENS.CouponRepository);
    let coupon = await coupons.findByCode(COUPON_CODE);
    if (!coupon) {
      coupon = await app.get(CreateCoupon).execute({
        code: COUPON_CODE,
        type: "percent",
        value: 10,
        minOrderPoisha: null,
        maxUsesTotal: null,
        maxUsesPerCustomer: null,
        validFrom: null,
        validUntil: null,
        scope: "all",
        actorId: owner.id,
      });
      console.log(`Created coupon ${coupon.id} (${COUPON_CODE})`);
    } else {
      console.log(`Reusing existing coupon ${coupon.id} (${COUPON_CODE})`);
    }

    // ---- 5. Capture everything an E2E test runner needs ----
    const outputPath = resolve(__dirname, "../.seed-output.json");
    writeFileSync(
      outputPath,
      JSON.stringify(
        {
          ownerEmail: OWNER_EMAIL,
          ownerPassword: OWNER_PASSWORD,
          ownerTotpSecret: totpSecret,
          productSlug: PRODUCT_SLUG,
          variantSku: VARIANT_SKU,
          couponCode: COUPON_CODE,
          deliveryDistrict: DELIVERY_DISTRICT,
          deliveryThana: DELIVERY_THANA,
        },
        null,
        2
      )
    );
    console.log(`\nWrote ${outputPath} — the Playwright E2E test reads this file for login + coupon data.`);
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
