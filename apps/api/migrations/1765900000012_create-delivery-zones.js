/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/checkout.md #4/#5/#6, "Data and API": the minimum this spec needs
  // to map a district+thana to a delivery charge, COD availability and the
  // advance-required flag. Deliberately scoped to exactly these columns —
  // no courier-specific fields (courier zone names, pickup points, etc.);
  // those are specs/courier-booking.md's job on top of this table later.
  // No admin CRUD endpoint for this table is built in this task (none is
  // in checkout.md's endpoint table) — rows are seeded below as realistic
  // placeholders so /checkout/quote and /checkout/order are testable
  // end-to-end. Real, ongoing address-list curation ("a maintained list"
  // per the PRD) is a follow-up for a future admin feature.
  pgm.createTable("delivery_zones", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    district: { type: "text", notNull: true },
    thana: { type: "text", notNull: true },
    zone_name: { type: "text", notNull: true },
    delivery_charge_poisha: { type: "integer", notNull: true, check: "delivery_charge_poisha >= 0" },
    cod_enabled: { type: "boolean", notNull: true, default: true },
    advance_required: { type: "boolean", notNull: true, default: false },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  // district/thana together are how checkout.md #4/#19 looks a zone up —
  // case handled at the application layer (normalized before querying), so
  // the stored text is whatever casing the seed/future admin tool used.
  pgm.addConstraint("delivery_zones", "delivery_zones_district_thana_unique", {
    unique: ["district", "thana"],
  });

  // A handful of realistic placeholder rows: a few Dhaka thanas (COD
  // enabled, no advance required) and a couple of outside-Dhaka districts
  // (advance required), per this task's seed guidance.
  pgm.sql(`
    INSERT INTO delivery_zones (district, thana, zone_name, delivery_charge_poisha, cod_enabled, advance_required)
    VALUES
      ('Dhaka', 'Dhanmondi', 'Dhaka Metro', 7000, true, false),
      ('Dhaka', 'Gulshan', 'Dhaka Metro', 7000, true, false),
      ('Dhaka', 'Mirpur', 'Dhaka Metro', 7000, true, false),
      ('Chattogram', 'Panchlaish', 'Outside Dhaka', 13000, true, true),
      ('Sylhet', 'Sylhet Sadar', 'Outside Dhaka', 15000, true, true)
  `);
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("delivery_zones");
};
