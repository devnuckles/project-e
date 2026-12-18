/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/checkout.md #5a and "Data and API": delivery_zones gains a charge
  // type, plus the two columns a per_kg zone needs. delivery_charge_poisha
  // (already on the table) is reused as-is for charge_type = 'fixed'.
  pgm.addColumns("delivery_zones", {
    charge_type: {
      type: "text",
      notNull: true,
      default: "fixed",
      check: "charge_type IN ('fixed', 'free', 'per_kg')",
    },
    per_kg_base_poisha: { type: "integer", check: "per_kg_base_poisha IS NULL OR per_kg_base_poisha >= 0" },
    per_kg_rate_poisha: { type: "integer", check: "per_kg_rate_poisha IS NULL OR per_kg_rate_poisha >= 0" },
  });

  // Single-row settings table (same "one admin-editable row" shape as
  // courier_district_defaults, but keyed by a fixed id=1 instead of a
  // natural key since there's only ever one). The CHECK on id enforces the
  // single row rather than relying on application discipline alone.
  pgm.createTable("shipping_settings", {
    id: { type: "integer", primaryKey: true, default: 1, check: "id = 1" },
    free_shipping_threshold_poisha: {
      type: "integer",
      check: "free_shipping_threshold_poisha IS NULL OR free_shipping_threshold_poisha >= 0",
    },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_by: { type: "text" },
  });
  pgm.sql(
    `INSERT INTO shipping_settings (id, free_shipping_threshold_poisha) VALUES (1, NULL)`
  );
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("shipping_settings");
  pgm.dropColumns("delivery_zones", ["charge_type", "per_kg_base_poisha", "per_kg_rate_poisha"]);
};
