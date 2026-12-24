/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("blocklisted_phones", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    // Normalized to +8801XXXXXXXXX (see customers/domain/phone.ts), same
    // shape PlaceOrder/Identity already normalize to — one canonical form
    // so a lookup never misses because of local-vs-international formatting.
    phone: { type: "text", notNull: true, unique: true },
    reason: { type: "text", notNull: true },
    created_by: { type: "uuid", notNull: true, references: "staff_accounts" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("blocklisted_phones");
};
