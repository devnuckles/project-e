/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("product_variants", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    product_id: { type: "uuid", notNull: true, references: "products", onDelete: "CASCADE" },
    // specs/catalog.md Edge cases: globally unique, not just per product.
    sku: { type: "text", notNull: true, unique: true },
    size: { type: "text", notNull: true },
    colour: { type: "text", notNull: true },
    price_poisha: { type: "integer", notNull: true },
    compare_at_price_poisha: { type: "integer" },
    active: { type: "boolean", notNull: true, default: true },
  });

  pgm.createIndex("product_variants", "product_id");
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("product_variants");
};
