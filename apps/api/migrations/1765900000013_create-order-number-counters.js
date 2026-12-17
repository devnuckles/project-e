/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/checkout.md "Data and API": order_number is QE-YYYY-NNNNNN,
  // sequential and scoped per year. A bare SERIAL can't reset per year and
  // an in-app counter can't be made race-safe without its own row lock, so
  // this is a tiny counter table incremented via one atomic
  // `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` per order creation
  // (see PgOrderNumberSequenceRepository) — the same "UPDATE ... RETURNING"
  // row-lock mechanics Inventory's reservation uses, applied to a counter
  // instead of a stock row.
  pgm.createTable("order_number_counters", {
    year: { type: "smallint", primaryKey: true },
    next_seq: { type: "integer", notNull: true, default: 1, check: "next_seq > 0" },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("order_number_counters");
};
