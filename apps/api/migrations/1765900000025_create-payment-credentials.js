/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/**
 * specs/store-settings.md "Data and API" — Owner-only encrypted credential
 * storage (Settings → Payments and couriers). `key` is free text, validated
 * against the code registry (CREDENTIAL_REGISTRY) in the application layer
 * only — same precedent as feature_flags.key, not courier_district_defaults'
 * CHECK-constrained `courier` column, since this registry is expected to
 * grow across releases without a migration each time.
 * `value_encrypted` is never plaintext — see
 * infrastructure/aes-credential-encryption.service.ts. Mutated/deleted in
 * place by design (an Owner can clear a credential) — no REVOKE UPDATE/DELETE.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.createTable("payment_credentials", {
    key: { type: "text", primaryKey: true },
    value_encrypted: { type: "text", notNull: true },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_by: { type: "text" },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("payment_credentials");
};
