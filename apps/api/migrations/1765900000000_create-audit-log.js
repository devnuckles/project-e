/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("audit_log", {
    id: "id",
    actor_type: { type: "text", notNull: true, check: "actor_type IN ('staff', 'customer', 'system')" },
    actor_id: { type: "text" },
    action: { type: "text", notNull: true },
    entity_type: { type: "text", notNull: true },
    entity_id: { type: "text", notNull: true },
    before: { type: "jsonb" },
    after: { type: "jsonb" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createIndex("audit_log", ["entity_type", "entity_id"]);
  pgm.createIndex("audit_log", ["created_at"]);

  // Append-only: every other module writes through AuditLogRepository and
  // never updates/deletes a row (same immutability precedent as
  // specs/stock-reservation.md's stock_ledger). Enforced at the grant
  // level, not just by convention, so an application bug can't silently
  // rewrite history.
  pgm.sql("REVOKE UPDATE, DELETE ON audit_log FROM PUBLIC");
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("audit_log");
};
