/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/stock-reservation.md "Data and API": one row per variant, PK is
  // variant_id itself (not a fresh UUID) since this table is 1:1 with
  // product_variants, which Catalog owns (see migration
  // 1765900000007_create-product-variants.js) — Inventory never recreates
  // or alters that table.
  pgm.createTable("variant_stock", {
    variant_id: { type: "uuid", primaryKey: true, references: "product_variants", onDelete: "CASCADE" },
    on_hand: { type: "integer", notNull: true, default: 0, check: "on_hand >= 0" },
    reserved: { type: "integer", notNull: true, default: 0, check: "reserved >= 0" },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  // specs/stock-reservation.md #3/#11: defense in depth behind the
  // conditional `UPDATE ... WHERE on_hand - reserved >= qty` that
  // ReserveStock relies on as its primary guard, and behind AdjustStock's
  // application-level pre-check (see PgVariantStockRepository.adjustOnHand).
  pgm.addConstraint("variant_stock", "variant_stock_available_nonnegative", "CHECK (on_hand - reserved >= 0)");
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("variant_stock");
};
