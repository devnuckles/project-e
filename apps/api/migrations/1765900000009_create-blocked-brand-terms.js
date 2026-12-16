/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/catalog.md #5: editable allow/deny list, no UPDATE/DELETE restriction
  // (unlike audit_log/stock_ledger — this one isn't a historical record).
  pgm.createTable("blocked_brand_terms", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    term: { type: "text", notNull: true, unique: true },
    added_by: { type: "text", notNull: true },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("blocked_brand_terms");
};
