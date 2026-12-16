/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

// specs/catalog.md #8: the six R1 categories are fixed — seeded here, no
// admin "create category" endpoint exists.
const CATEGORIES = [
  { slug: "jeans", name_bn: "জিন্স", name_en: "Jeans" },
  { slug: "wide-leg-and-palazzo", name_bn: "ওয়াইড-লেগ ও প্যালাজো", name_en: "Wide-leg and palazzo" },
  { slug: "baggy-and-cargo", name_bn: "ব্যাগি ও কার্গো", name_en: "Baggy and cargo" },
  { slug: "t-shirts", name_bn: "টি-শার্ট", name_en: "T-shirts" },
  { slug: "shirts", name_bn: "শার্ট", name_en: "Shirts" },
  { slug: "tops", name_bn: "টপস", name_en: "Tops" },
];

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("categories", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    slug: { type: "text", notNull: true, unique: true },
    name_bn: { type: "text", notNull: true },
    name_en: { type: "text", notNull: true },
  });

  for (const category of CATEGORIES) {
    pgm.sql(
      `INSERT INTO categories (slug, name_bn, name_en) VALUES ('${category.slug}', '${category.name_bn}', '${category.name_en}')`
    );
  }
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("categories");
};
