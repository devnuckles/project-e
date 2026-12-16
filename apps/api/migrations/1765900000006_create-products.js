/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("products", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    slug: { type: "text", notNull: true, unique: true },
    category_id: { type: "uuid", notNull: true, references: "categories", onDelete: "RESTRICT" },
    title_bn: { type: "text" },
    title_en: { type: "text" },
    description_bn: { type: "text" },
    description_en: { type: "text" },
    fit: { type: "text" },
    fabric_composition: { type: "text" },
    fabric_weight_gsm: { type: "integer" },
    care_notes_bn: { type: "text" },
    care_notes_en: { type: "text" },
    qc_date: { type: "date" },
    qc_stitching_notes: { type: "text" },
    size_chart_id: { type: "uuid", references: "size_charts", onDelete: "RESTRICT" },
    status: { type: "text", notNull: true, default: "draft", check: "status IN ('draft', 'published', 'scheduled')" },
    scheduled_publish_at: { type: "timestamptz" },
    meta_title_bn: { type: "text" },
    meta_title_en: { type: "text" },
    meta_description_bn: { type: "text" },
    meta_description_en: { type: "text" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createIndex("products", "category_id");
  pgm.createIndex("products", "status");
  // specs/catalog.md #4: the scheduled-publish job's due-query.
  pgm.createIndex("products", "scheduled_publish_at", { where: "status = 'scheduled'" });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("products");
};
