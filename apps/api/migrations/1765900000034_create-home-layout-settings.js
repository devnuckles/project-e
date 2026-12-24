/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/home-layout.md: singleton row (same idiom as tracking_settings),
  // one ordered jsonb array of { key, enabled } — order = array order.
  pgm.createTable("home_layout_settings", {
    singleton: { type: "boolean", primaryKey: true, default: true, notNull: true, check: "singleton" },
    sections: { type: "jsonb", notNull: true, default: pgm.func("'[]'::jsonb") },
    updated_at: { type: "timestamptz" },
    updated_by: { type: "uuid", references: "staff_accounts" },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("home_layout_settings");
};
