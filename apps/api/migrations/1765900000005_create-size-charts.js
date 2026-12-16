/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("size_charts", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    name: { type: "text", notNull: true },
    // specs/catalog.md #7: per-size rows of waist/hip/rise/inseam/thigh/length, cm and inches.
    measurements: { type: "jsonb", notNull: true },
    model_height_cm: { type: "integer", notNull: true },
    model_size_worn: { type: "text", notNull: true },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("size_charts");
};
