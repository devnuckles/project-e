/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("product_images", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    product_id: { type: "uuid", notNull: true, references: "products", onDelete: "CASCADE" },
    url: { type: "text", notNull: true },
    alt_text_bn: { type: "text" },
    alt_text_en: { type: "text" },
    position: { type: "integer", notNull: true },
    is_video: { type: "boolean", notNull: true, default: false },
  });

  pgm.createIndex("product_images", ["product_id", "position"]);
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("product_images");
};
