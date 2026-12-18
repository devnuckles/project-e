/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/courier-booking.md "Data and API": courier_webhook_events — every
  // inbound webhook call is logged here, deduped via the unique
  // (courier, event_id_or_hash) pair (spec #9/test case 9: a duplicate
  // delivery is deduped and processed only once).
  //
  // `processed` is mutated after insert (the dedupe-then-process flow), so
  // this is not append-only — no REVOKE UPDATE/DELETE, same reasoning as
  // courier_bookings.
  pgm.createTable("courier_webhook_events", {
    id: { type: "uuid", primaryKey: true },
    courier: { type: "text", notNull: true, check: "courier IN ('pathao', 'steadfast')" },
    event_id_or_hash: { type: "text", notNull: true },
    consignment_id: { type: "text" },
    payload: { type: "jsonb", notNull: true },
    received_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    processed: { type: "boolean", notNull: true, default: false },
  });

  pgm.addConstraint("courier_webhook_events", "courier_webhook_events_courier_event_unique", {
    unique: ["courier", "event_id_or_hash"],
  });
  pgm.createIndex("courier_webhook_events", "consignment_id");
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("courier_webhook_events");
};
