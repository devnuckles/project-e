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
