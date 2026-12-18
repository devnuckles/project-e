/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/checkout.md #5a / "Data and API": per-item shippable weight, same
  // table/precedent as fabric_weight_gsm (1765900000006_create-products.js).
  // Nullable — Ordering falls back to the Courier module's configured
  // default item weight (COURIER_DEFAULT_ITEM_WEIGHT_GRAMS) when null, per
  // the spec's own fallback language, rather than inventing a second default.
  pgm.addColumn("products", {
    shipping_weight_grams: { type: "integer" },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropColumn("products", "shipping_weight_grams");
};
