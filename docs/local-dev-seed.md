# Local dev seed data

`apps/api/scripts/seed-local.ts` seeds a known-good dataset through the real
application use-cases (not raw SQL), against the stack in
`docker-compose.dev.yml`. Run once per fresh db:

```
docker compose -f docker-compose.dev.yml up -d --build
DATABASE_URL=postgresql://qe_dev:dev_local_only_password@localhost:5433/queens_export_dev \
  bun run apps/api/scripts/seed-local.ts
```

## Seeded data (local dev only — never real credentials)

- **Owner staff account**
  - email: `owner@queensexport.local`
  - password: `DevOwner#2026Local`
  - TOTP: re-enrolled fresh on every seed run (otplib generates the secret
    internally; there's no way to hardcode it through the real enrollment
    use-case). The plaintext base32 secret is written to
    `apps/api/.seed-output.json` (gitignored) as `ownerTotpSecret`. A test
    runner should read that file and call otplib's
    `authenticator.generate(secret)` to compute a valid 6-digit code.
- **Product**: slug `seed-navy-wide-leg-jeans`, variant SKU
  `SEED-NAVY-WIDE-LEG-M` (size M), price 1500.00 BDT, published, 20 in stock.
- **Delivery zone**: Dhaka / Dhanmondi, fixed charge 60.00 BDT, COD enabled.
- **Coupon**: code `SEEDWELCOME10`, 10% off, no minimum order, unlimited use.
- **Expanded catalog** (`EXPANDED_PRODUCTS` in `seed-local.ts`, no exact
  value depended on by anything — purely so the storefront isn't empty when
  browsed locally): 14 more published products, 2-3 per real
  migration-seeded category (jeans, wide-leg and palazzo, baggy and cargo,
  t-shirts, shirts, tops), each with bilingual (Bangla + English)
  titles/descriptions and 2-4 size variants (S/M/L/XL). 5 products are
  `featured` (bestseller badge on the home page); 6 products have a genuine
  `compareAtPricePoisha` above the real price (sale badge). Stock is varied
  per variant via `AdjustStock` — most variants have healthy stock, a few
  are intentionally low or 0 (a realistic sold-out size).
- **Banners**: two home-page banners ("New Arrivals Are Here" and "Up to
  20% Off Selected Styles"), created through `UploadBannerMedia`/
  `CreateBanner` so the hero section isn't empty.

## `.seed-output.json` shape

```json
{
  "ownerEmail": "owner@queensexport.local",
  "ownerPassword": "DevOwner#2026Local",
  "ownerTotpSecret": "<base32 secret, different every run>",
  "productSlug": "seed-navy-wide-leg-jeans",
  "variantSku": "SEED-NAVY-WIDE-LEG-M",
  "couponCode": "SEEDWELCOME10",
  "deliveryDistrict": "Dhaka",
  "deliveryThana": "Dhanmondi"
}
```
