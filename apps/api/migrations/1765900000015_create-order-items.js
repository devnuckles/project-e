/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/checkout.md "Data and API": order_items. sku/size are copied at
  // order-creation time from Catalog's product_variants (via the new
  // GetVariantForOrder read), not re-joined live, so an order's receipt
  // stays accurate even if the variant's sku/size/price changes later.
  pgm.createTable("order_items", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    order_id: { type: "uuid", notNull: true, references: "orders", onDelete: "CASCADE" },
    variant_id: { type: "uuid", notNull: true, references: "product_variants" },
    sku: { type: "text", notNull: true },
    size: { type: "text", notNull: true },
    quantity: { type: "integer", notNull: true, check: "quantity > 0" },
    unit_price_poisha: { type: "integer", notNull: true, check: "unit_price_poisha >= 0" },
    line_total_poisha: { type: "integer", notNull: true, check: "line_total_poisha >= 0" },
  });

  pgm.createIndex("order_items", "order_id");
  // specs/checkout.md #7 (duplicate-order detection) and the first-time/
  // high-value risk flag both look up a phone's recent order lines by
  // variant, joining through orders.
  pgm.createIndex("order_items", "variant_id");
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("order_items");
};
