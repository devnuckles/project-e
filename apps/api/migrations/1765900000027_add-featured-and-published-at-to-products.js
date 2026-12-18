/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/**
 * specs/merchandising.md #1, #3: `featured` is a plain admin-curated
 * bestseller flag (never computed); `published_at` backs the "New" badge
 * window and is set once on first publish, not on every re-publish.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.addColumns("products", {
    featured: { type: "boolean", notNull: true, default: false },
    published_at: { type: "timestamptz" },
  });

  pgm.createIndex("products", "featured", { where: "featured = true" });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropColumns("products", ["featured", "published_at"]);
};
