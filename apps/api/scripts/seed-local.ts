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
import type { ProductVariant } from "../src/modules/catalog/domain/product-variant.entity";
import { AdjustStock } from "../src/modules/inventory/application/adjust-stock";
import { GetVariantStock } from "../src/modules/inventory/application/get-variant-stock";
import { UpsertDeliveryZone } from "../src/modules/ordering/application/upsert-delivery-zone";
import { ORDERING_TOKENS } from "../src/modules/ordering/ordering.tokens";
import type { DeliveryZoneRepository } from "../src/modules/ordering/domain/ports/delivery-zone.repository";
import { CreateCoupon } from "../src/modules/coupons/application/create-coupon";
import { COUPONS_TOKENS } from "../src/modules/coupons/coupons.tokens";
import type { CouponRepository } from "../src/modules/coupons/domain/ports/coupon.repository";
import { CreateBanner } from "../src/modules/content/application/create-banner";
import { UploadBannerMedia } from "../src/modules/content/application/upload-banner-media";
import { CONTENT_TOKENS } from "../src/modules/content/content.tokens";
import type { BannerRepository } from "../src/modules/content/domain/ports/banner.repository";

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
 *
 * In addition to that fixed, E2E-depended-on set above, this script also
 * seeds a broader catalog (EXPANDED_PRODUCTS below — a couple of products
 * per real migration-seeded category, varied prices/stock, a few featured
 * and a few with a compare-at price) plus two home-page banners, purely so
 * the storefront doesn't look empty when browsed locally. None of that is
 * depended on by exact value anywhere — it's additive and safe to reshape.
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

interface ExpandedVariantSeed {
  readonly size: string;
  readonly stock: number;
}

interface ExpandedProductSeed {
  readonly slug: string;
  readonly categorySlug: string;
  readonly skuPrefix: string;
  readonly colour: string;
  readonly titleBn: string;
  readonly titleEn: string;
  readonly descriptionBn: string;
  readonly descriptionEn: string;
  readonly featured: boolean;
  readonly pricePoisha: number;
  readonly compareAtPricePoisha: number | null;
  readonly variants: readonly ExpandedVariantSeed[];
}

/**
 * A realistic-looking storefront catalog, local dev/demo only — 2-3 products
 * per real migration-seeded category (apps/api/migrations/1765900000004_create-categories.js),
 * 2-4 size variants each, a handful featured (bestseller badge) and a
 * handful with a genuine compareAtPricePoisha (sale badge — specs/merchandising.md
 * #1-#2). A few variants are intentionally 0/low stock (realistic sold-out
 * sizes), most have healthy stock.
 */
const EXPANDED_PRODUCTS: readonly ExpandedProductSeed[] = [
  // ---- jeans (one more already exists: seed-navy-wide-leg-jeans) ----
  {
    slug: "slim-fit-ankle-jeans",
    categorySlug: "jeans",
    skuPrefix: "SEED-SLIM-ANKLE",
    colour: "Charcoal",
    titleBn: "স্লিম-ফিট অ্যাংকেল জিন্স",
    titleEn: "Slim-Fit Ankle Jeans",
    descriptionBn: "আরামদায়ক স্ট্রেচ ডেনিমে তৈরি স্লিম-ফিট অ্যাংকেল-লেংথ জিন্স, দৈনন্দিন পরার জন্য উপযুক্ত।",
    descriptionEn: "Slim-fit, ankle-length jeans in comfortable stretch denim — a clean, tapered everyday silhouette.",
    featured: false,
    pricePoisha: 135_000,
    compareAtPricePoisha: 160_000,
    variants: [
      { size: "S", stock: 22 },
      { size: "M", stock: 34 },
      { size: "L", stock: 0 },
    ],
  },
  {
    slug: "high-waist-mom-jeans",
    categorySlug: "jeans",
    skuPrefix: "SEED-MOM-JEANS",
    colour: "Light Blue",
    titleBn: "হাই-ওয়েস্ট মম জিন্স",
    titleEn: "High-Waist Mom Jeans",
    descriptionBn: "ভিনটেজ-অনুপ্রাণিত হাই-ওয়েস্ট মম-ফিট জিন্স, রিল্যাক্সড হিপ ও টেপার্ড অ্যাংকেলসহ।",
    descriptionEn: "A vintage-inspired, high-waist mom fit with a relaxed hip and tapered ankle.",
    featured: true,
    pricePoisha: 155_000,
    compareAtPricePoisha: null,
    variants: [
      { size: "S", stock: 18 },
      { size: "M", stock: 40 },
      { size: "L", stock: 27 },
      { size: "XL", stock: 5 },
    ],
  },
  // ---- wide-leg-and-palazzo ----
  {
    slug: "black-palazzo-trousers",
    categorySlug: "wide-leg-and-palazzo",
    skuPrefix: "SEED-BLACK-PALAZZO",
    colour: "Black",
    titleBn: "ব্ল্যাক প্যালাজো ট্রাউজার্স",
    titleEn: "Black Palazzo Trousers",
    descriptionBn: "হালকা ফ্লোয়ি ফ্যাব্রিকে তৈরি উঁচু কোমরের প্যালাজো ট্রাউজার্স, অফিস থেকে ইফতার পার্টি — সবখানে মানানসই।",
    descriptionEn: "A high-waist palazzo cut in lightweight, flowy fabric that moves easily from office to iftar party.",
    featured: false,
    pricePoisha: 120_000,
    compareAtPricePoisha: null,
    variants: [
      { size: "M", stock: 30 },
      { size: "L", stock: 45 },
      { size: "XL", stock: 12 },
    ],
  },
  {
    slug: "flowy-wide-leg-pants",
    categorySlug: "wide-leg-and-palazzo",
    skuPrefix: "SEED-WIDE-LEG",
    colour: "Terracotta",
    titleBn: "ফ্লোয়ি ওয়াইড-লেগ প্যান্ট",
    titleEn: "Flowy Wide-Leg Pants",
    descriptionBn: "টেরাকোটা রঙের ওয়াইড-লেগ প্যান্ট, নরম ড্রেপ ও সাইড পকেটসহ — গরম আবহাওয়ার জন্য উপযুক্ত।",
    descriptionEn: "Terracotta wide-leg pants with a soft drape and side pockets — built for warm-weather comfort.",
    featured: true,
    pricePoisha: 135_000,
    compareAtPricePoisha: 155_000,
    variants: [
      { size: "S", stock: 20 },
      { size: "M", stock: 36 },
      { size: "L", stock: 0 },
    ],
  },
  // ---- baggy-and-cargo ----
  {
    slug: "olive-cargo-joggers",
    categorySlug: "baggy-and-cargo",
    skuPrefix: "SEED-OLIVE-CARGO",
    colour: "Olive",
    titleBn: "অলিভ কার্গো জগার্স",
    titleEn: "Olive Cargo Joggers",
    descriptionBn: "ইলাস্টিক কোমর ও কাফসহ রিল্যাক্সড-ফিট কার্গো জগার্স, একাধিক পকেটসহ।",
    descriptionEn: "Relaxed-fit cargo joggers with an elastic waist and cuffs, plus multiple utility pockets.",
    featured: false,
    pricePoisha: 145_000,
    compareAtPricePoisha: null,
    variants: [
      { size: "S", stock: 15 },
      { size: "M", stock: 28 },
      { size: "L", stock: 33 },
      { size: "XL", stock: 9 },
    ],
  },
  {
    slug: "baggy-denim-cargo-pants",
    categorySlug: "baggy-and-cargo",
    skuPrefix: "SEED-BAGGY-CARGO",
    colour: "Washed Blue",
    titleBn: "ব্যাগি ডেনিম কার্গো প্যান্ট",
    titleEn: "Baggy Denim Cargo Pants",
    descriptionBn: "ওয়াশড ডেনিমে তৈরি ব্যাগি-ফিট কার্গো প্যান্ট, সাইড কার্গো পকেট ও স্টিচড ডিটেইলসহ।",
    descriptionEn: "Baggy-fit cargo pants in washed denim, with side cargo pockets and topstitched detailing.",
    featured: false,
    pricePoisha: 170_000,
    compareAtPricePoisha: 195_000,
    variants: [
      { size: "M", stock: 24 },
      { size: "L", stock: 31 },
      { size: "XL", stock: 3 },
    ],
  },
  // ---- t-shirts ----
  {
    slug: "basic-cotton-crew-tee",
    categorySlug: "t-shirts",
    skuPrefix: "SEED-CREW-TEE",
    colour: "White",
    titleBn: "বেসিক কটন ক্রু টি-শার্ট",
    titleEn: "Basic Cotton Crew Tee",
    descriptionBn: "১০০% কটনে তৈরি নরম, নিঃশ্বাসযোগ্য ক্রু-নেক টি-শার্ট — প্রতিদিনের বেসিক।",
    descriptionEn: "A soft, breathable crew-neck tee in 100% cotton — the everyday basic.",
    featured: true,
    pricePoisha: 65_000,
    compareAtPricePoisha: null,
    variants: [
      { size: "S", stock: 50 },
      { size: "M", stock: 60 },
      { size: "L", stock: 45 },
      { size: "XL", stock: 20 },
    ],
  },
  {
    slug: "oversized-graphic-tee",
    categorySlug: "t-shirts",
    skuPrefix: "SEED-GRAPHIC-TEE",
    colour: "Black",
    titleBn: "ওভারসাইজড গ্রাফিক টি-শার্ট",
    titleEn: "Oversized Graphic Tee",
    descriptionBn: "ড্রপ-শোল্ডার কাটে তৈরি ওভারসাইজড গ্রাফিক-প্রিন্ট টি-শার্ট, হেভি কটন জার্সিতে।",
    descriptionEn: "An oversized, drop-shoulder graphic tee in heavyweight cotton jersey.",
    featured: false,
    pricePoisha: 75_000,
    compareAtPricePoisha: 90_000,
    variants: [
      { size: "S", stock: 25 },
      { size: "M", stock: 38 },
      { size: "L", stock: 0 },
    ],
  },
  {
    slug: "ribbed-fitted-tee",
    categorySlug: "t-shirts",
    skuPrefix: "SEED-RIBBED-TEE",
    colour: "Maroon",
    titleBn: "রিবড ফিটেড টি-শার্ট",
    titleEn: "Ribbed Fitted Tee",
    descriptionBn: "স্ট্রেচি রিবড ফ্যাব্রিকে তৈরি ফিটেড টি-শার্ট, লেয়ারিং বা একক পরার জন্য উপযুক্ত।",
    descriptionEn: "A fitted tee in stretchy ribbed fabric — works layered or worn on its own.",
    featured: false,
    pricePoisha: 70_000,
    compareAtPricePoisha: null,
    variants: [
      { size: "S", stock: 19 },
      { size: "M", stock: 27 },
      { size: "L", stock: 14 },
    ],
  },
  // ---- shirts ----
  {
    slug: "white-cotton-formal-shirt",
    categorySlug: "shirts",
    skuPrefix: "SEED-FORMAL-SHIRT",
    colour: "White",
    titleBn: "হোয়াইট কটন ফরমাল শার্ট",
    titleEn: "White Cotton Formal Shirt",
    descriptionBn: "ক্রিস্প কটন পপলিনে তৈরি ক্লাসিক ফরমাল শার্ট, অফিস বা ফরমাল অনুষ্ঠানের জন্য উপযুক্ত।",
    descriptionEn: "A classic formal shirt in crisp cotton poplin, suited to office wear or formal occasions.",
    featured: true,
    pricePoisha: 110_000,
    compareAtPricePoisha: null,
    variants: [
      { size: "S", stock: 21 },
      { size: "M", stock: 35 },
      { size: "L", stock: 29 },
      { size: "XL", stock: 6 },
    ],
  },
  {
    slug: "printed-rayon-shirt",
    categorySlug: "shirts",
    skuPrefix: "SEED-RAYON-SHIRT",
    colour: "Floral Print",
    titleBn: "প্রিন্টেড রেয়ন শার্ট",
    titleEn: "Printed Rayon Shirt",
    descriptionBn: "হালকা রেয়ন ফ্যাব্রিকে ফ্লোরাল প্রিন্টের শার্ট, রিল্যাক্সড ফিট ও বাটন-ডাউন ফ্রন্টসহ।",
    descriptionEn: "A floral-print shirt in lightweight rayon, relaxed fit with a button-down front.",
    featured: false,
    pricePoisha: 105_000,
    compareAtPricePoisha: 125_000,
    variants: [
      { size: "S", stock: 16 },
      { size: "M", stock: 23 },
      { size: "L", stock: 0 },
    ],
  },
  // ---- tops ----
  {
    slug: "satin-cami-top",
    categorySlug: "tops",
    skuPrefix: "SEED-CAMI-TOP",
    colour: "Blush Pink",
    titleBn: "সাটিন ক্যামি টপ",
    titleEn: "Satin Cami Top",
    descriptionBn: "মসৃণ সাটিন ফ্যাব্রিকে তৈরি অ্যাডজাস্টেবল-স্ট্র্যাপ ক্যামি টপ, ইভিনিং আউটফিটের জন্য উপযুক্ত।",
    descriptionEn: "An adjustable-strap cami top in smooth satin, dressy enough for an evening out.",
    featured: false,
    pricePoisha: 85_000,
    compareAtPricePoisha: null,
    variants: [
      { size: "S", stock: 30 },
      { size: "M", stock: 40 },
      { size: "L", stock: 17 },
    ],
  },
  {
    slug: "floral-wrap-top",
    categorySlug: "tops",
    skuPrefix: "SEED-WRAP-TOP",
    colour: "Floral Print",
    titleBn: "ফ্লোরাল র‍্যাপ টপ",
    titleEn: "Floral Wrap Top",
    descriptionBn: "ফ্লোরাল প্রিন্টের র‍্যাপ-স্টাইল টপ, ভি-নেক ও টাই-ওয়েস্ট ডিটেইলসহ।",
    descriptionEn: "A wrap-style top in floral print with a flattering V-neck and tie-waist detail.",
    featured: true,
    pricePoisha: 95_000,
    compareAtPricePoisha: 110_000,
    variants: [
      { size: "S", stock: 22 },
      { size: "M", stock: 31 },
      { size: "L", stock: 26 },
      { size: "XL", stock: 4 },
    ],
  },
  {
    slug: "boxy-crop-top",
    categorySlug: "tops",
    skuPrefix: "SEED-CROP-TOP",
    colour: "Lavender",
    titleBn: "বক্সি ক্রপ টপ",
    titleEn: "Boxy Crop Top",
    descriptionBn: "রিল্যাক্সড বক্সি ফিটের ক্রপ টপ, হাই-ওয়েস্ট বটমসের সাথে পরার জন্য উপযুক্ত।",
    descriptionEn: "A relaxed, boxy-fit crop top designed to pair with high-waist bottoms.",
    featured: false,
    pricePoisha: 80_000,
    compareAtPricePoisha: null,
    variants: [
      { size: "S", stock: 28 },
      { size: "M", stock: 33 },
      { size: "L", stock: 0 },
    ],
  },
];

interface BannerSeed {
  readonly headline: string;
  readonly linkTarget: string;
  readonly altText: string;
  readonly sortOrder: number;
}

const BANNERS: readonly BannerSeed[] = [
  {
    headline: "New Arrivals Are Here",
    linkTarget: "/products?sort=newest",
    altText: "Banner promoting the newest arrivals",
    sortOrder: 0,
  },
  {
    headline: "Up to 20% Off Selected Styles",
    linkTarget: "/products",
    altText: "Banner promoting discounted styles",
    sortOrder: 1,
  },
];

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

    // ---- 5. Expanded catalog, purely so the storefront doesn't look empty
    // (not depended on by exact value anywhere — see EXPANDED_PRODUCTS) ----
    const categories = await app.get(ListCategories).execute();
    let createdProducts = 0;
    let createdVariants = 0;
    for (const seed of EXPANDED_PRODUCTS) {
      const category = categories.find((c) => c.slug === seed.categorySlug);
      if (!category) {
        console.warn(`Skipping "${seed.slug}" — category "${seed.categorySlug}" not found.`);
        continue;
      }

      let expProduct = await products.findBySlug(seed.slug);
      if (!expProduct) {
        expProduct = await app.get(CreateProduct).execute({
          slug: seed.slug,
          categoryId: category.id,
          titleBn: seed.titleBn,
          titleEn: seed.titleEn,
          descriptionBn: seed.descriptionBn,
          descriptionEn: seed.descriptionEn,
          featured: seed.featured,
        });
        createdProducts += 1;
      }

      const createdVariantEntities: { variant: ProductVariant; desiredStock: number }[] = [];
      for (const v of seed.variants) {
        const sku = `${seed.skuPrefix}-${v.size}`;
        let expVariant = await variants.findBySku(sku);
        if (!expVariant) {
          expVariant = await app.get(CreateVariant).execute({
            productId: expProduct.id,
            sku,
            size: v.size,
            colour: seed.colour,
            pricePoisha: seed.pricePoisha,
            compareAtPricePoisha: seed.compareAtPricePoisha,
          });
          createdVariants += 1;
        }
        createdVariantEntities.push({ variant: expVariant, desiredStock: v.stock });
      }

      if (expProduct.status !== "published") {
        await app.get(AddProductImage).execute({
          productId: expProduct.id,
          media: { filename: "seed.png", mimeType: "image/png", data: FAKE_PNG },
          altTextBn: seed.titleBn,
          altTextEn: seed.titleEn,
        });
        await app.get(PublishProduct).execute({ productId: expProduct.id, actorId: owner.id });
      }

      for (const { variant: expVariant, desiredStock } of createdVariantEntities) {
        if (desiredStock <= 0) continue; // nothing to top up — 0 is the realistic sold-out state
        const stock = await app.get(GetVariantStock).execute(expVariant.id);
        const available = stock?.available ?? 0;
        if (available < desiredStock) {
          await app.get(AdjustStock).execute({
            variantId: expVariant.id,
            delta: desiredStock - available,
            reason: "other",
            note: "Local dev seed (seed-local.ts expanded catalog)",
            actorId: owner.id,
          });
        }
      }
    }
    console.log(
      `Expanded catalog: ${EXPANDED_PRODUCTS.length} products considered, ${createdProducts} created, ${createdVariants} variants created.`
    );

    // ---- 6. Home-page banners ----
    const banners = app.get<BannerRepository>(CONTENT_TOKENS.BannerRepository);
    const existingBanners = await banners.listAll();
    let createdBanners = 0;
    for (const seed of BANNERS) {
      if (existingBanners.some((b) => b.toProps().headline === seed.headline)) {
        continue;
      }
      const stored = await app.get(UploadBannerMedia).execute({ filename: "banner.png", mimeType: "image/png", data: FAKE_PNG });
      await app.get(CreateBanner).execute({
        mediaUrl: stored.url,
        altText: seed.altText,
        headline: seed.headline,
        linkTarget: seed.linkTarget,
        active: true,
        sortOrder: seed.sortOrder,
        actorId: owner.id,
      });
      createdBanners += 1;
    }
    console.log(`Banners: ${BANNERS.length} considered, ${createdBanners} created.`);

    // ---- 7. Capture everything an E2E test runner needs ----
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
