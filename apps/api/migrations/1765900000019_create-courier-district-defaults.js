/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/courier-booking.md #2/behaviour and "Data and API":
  // courier_district_defaults — Settings → Payments and couriers, per-district
  // default courier, Owner/Manager-editable (PRD's "Courier booking and
  // labels" permission row). Mutated in place on every settings edit — no
  // REVOKE UPDATE/DELETE, same as feature_flags.
  pgm.createTable("courier_district_defaults", {
    district: { type: "text", primaryKey: true },
    courier: { type: "text", notNull: true, check: "courier IN ('pathao', 'steadfast')" },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_by: { type: "text" },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("courier_district_defaults");
};
