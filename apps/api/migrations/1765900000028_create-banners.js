/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/**
 * specs/merchandising.md #6-#9. Ephemeral marketing content, not a
 * financial/audit-grade ledger (unlike stock_ledger/audit_log) — hard
 * delete is fine, no REVOKE UPDATE/DELETE here.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.createTable("banners", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    media_url: { type: "text", notNull: true },
    alt_text: { type: "text" },
    headline: { type: "text", notNull: true },
    link_target: { type: "text", notNull: true },
    starts_at: { type: "timestamptz" },
    ends_at: { type: "timestamptz" },
    active: { type: "boolean", notNull: true, default: true },
    sort_order: { type: "integer", notNull: true, default: 0 },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  // specs/merchandising.md #7: the live-banner read filters on exactly these.
  pgm.createIndex("banners", ["active", "sort_order"]);
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("banners");
};
