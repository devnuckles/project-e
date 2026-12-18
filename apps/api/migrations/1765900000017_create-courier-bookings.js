/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/courier-booking.md "Data and API": courier_bookings — one row per
  // order, enforced by the unique constraint on order_id (spec #6/test case
  // 10: "two simultaneous Book clicks → exactly one booking is created, the
  // second receives 409 already booked" — this is the actual guard, BookCourier
  // just reports the pg unique-violation back as a domain error).
  //
  // Unlike audit_log/stock_ledger, this table is mutated in place by design
  // (RefreshCourierStatus updates status/status_checked_at,
  // RetryFailedCourierBookings updates retry_count/last_error) — no REVOKE
  // UPDATE/DELETE here.
  //
  // next_retry_at and needs_manual_retry are implementation-necessary
  // additions beyond the spec's own "Data and API" column list (flagged in
  // the build report, same as orders.cancelled_reason/updated_at before it):
  // #7's 1m/5m/15m/1h backoff schedule needs somewhere to store "when is
  // this due next" and "has it exhausted its retry budget" — retry_count
  // alone can't express either without recomputing from booked_at on every
  // worker tick.
  pgm.createTable("courier_bookings", {
    id: { type: "uuid", primaryKey: true },
    order_id: { type: "uuid", notNull: true },
    courier: { type: "text", notNull: true, check: "courier IN ('pathao', 'steadfast')" },
    consignment_id: { type: "text" },
    tracking_code: { type: "text" },
    status: { type: "text", notNull: true, default: "pending" },
    status_checked_at: { type: "timestamptz" },
    cod_amount_poisha: { type: "integer", notNull: true, check: "cod_amount_poisha >= 0" },
    booked_by: { type: "text" },
    booked_at: { type: "timestamptz" },
    last_error: { type: "text" },
    retry_count: { type: "integer", notNull: true, default: 0 },
    next_retry_at: { type: "timestamptz" },
    needs_manual_retry: { type: "boolean", notNull: true, default: false },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.addConstraint("courier_bookings", "courier_bookings_order_id_unique", { unique: ["order_id"] });

  // RetryFailedCourierBookings.execute(now)'s due-query.
  pgm.createIndex("courier_bookings", ["needs_manual_retry", "next_retry_at"]);
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("courier_bookings");
};
