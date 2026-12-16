/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("stock_ledger", {
    id: "id",
    variant_id: { type: "uuid", notNull: true, references: "product_variants" },
    movement_type: {
      type: "text",
      notNull: true,
      check: "movement_type IN ('purchase', 'reserve', 'release', 'sale', 'return', 'adjustment')",
    },
    quantity: { type: "integer", notNull: true },
    reference_type: { type: "text", notNull: true, check: "reference_type IN ('order', 'lot', 'adjustment')" },
    reference_id: { type: "text", notNull: true },
    note: { type: "text" },
    created_by: { type: "text" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createIndex("stock_ledger", "variant_id");

  // specs/stock-reservation.md #36/test case 8: the idempotency mechanism
  // for a retried release/deduct call — see
  // PgStockLedgerRepository.insertIfAbsent for how a violation of this
  // constraint is turned into a safe no-op instead of an error. reference_id
  // is scoped to orderId+variantId (not orderId alone) by the application
  // layer — see reserve-stock.ts's docblock — so a legitimate multi-line
  // order's lines don't collide with each other here.
  pgm.addConstraint("stock_ledger", "stock_ledger_reference_unique", {
    unique: ["reference_type", "reference_id", "movement_type"],
  });

  // Append-only: same precedent as 1765900000000_create-audit-log.js. No
  // application code path, and no database role the app uses, has
  // UPDATE/DELETE on this table (spec #36, acceptance criterion 4, test
  // case 7).
  pgm.sql("REVOKE UPDATE, DELETE ON stock_ledger FROM PUBLIC");
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("stock_ledger");
};
