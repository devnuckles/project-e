/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("tracking_settings", {
    singleton: { type: "boolean", primaryKey: true, default: true, notNull: true, check: "singleton" },
    meta_pixel_id: { type: "text" },
    ga4_measurement_id: { type: "text" },
    tracking_enabled: { type: "boolean", notNull: true, default: false },
    updated_at: { type: "timestamptz" },
    updated_by: { type: "uuid", references: "staff_accounts" },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("tracking_settings");
};
