/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/**
 * specs/store-settings.md "Data and API" — a true singleton row. The
 * `singleton boolean primary key default true check (singleton)` idiom
 * guarantees at most one row can ever exist: the only legal primary-key
 * value is `true`, so a second INSERT always collides with the first.
 * Mutated in place on every save — no REVOKE UPDATE/DELETE, same as
 * feature_flags/courier_district_defaults.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.createTable("store_settings", {
    singleton: { type: "boolean", primaryKey: true, default: true, notNull: true, check: "singleton" },
    store_name: { type: "text", notNull: true, default: "" },
    logo_url: { type: "text" },
    trade_licence_number: { type: "text" },
    business_id: { type: "text" },
    contact_phone: { type: "text" },
    contact_email: { type: "text" },
    contact_address: { type: "text" },
    policy_terms_bn: { type: "text" },
    policy_terms_en: { type: "text" },
    policy_privacy_bn: { type: "text" },
    policy_privacy_en: { type: "text" },
    policy_return_exchange_bn: { type: "text" },
    policy_return_exchange_en: { type: "text" },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_by: { type: "text" },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("store_settings");
};
