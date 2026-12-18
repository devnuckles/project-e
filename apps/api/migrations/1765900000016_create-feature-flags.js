exports.shorthands = undefined;

/**
 * Unlike audit_log/stock_ledger, this table is mutated in place by design
 * (Owner toggles `enabled`) — no REVOKE UPDATE/DELETE here.
 */
exports.up = (pgm) => {
  pgm.createTable("feature_flags", {
    key: { type: "text", primaryKey: true },
    enabled: { type: "boolean", notNull: true, default: false },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_by: { type: "text" },
  });
};

exports.down = (pgm) => {
  pgm.dropTable("feature_flags");
};
