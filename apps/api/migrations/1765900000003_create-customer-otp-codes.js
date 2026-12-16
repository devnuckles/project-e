/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("customer_otp_codes", {
    // App-generated (crypto.randomUUID()) — see PgOtpCodeRepository.
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    phone: { type: "text", notNull: true },
    code_hash: { type: "text", notNull: true },
    expires_at: { type: "timestamptz", notNull: true },
    consumed_at: { type: "timestamptz" },
    requested_ip: { type: "inet" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  // findActiveByPhone filters phone + consumed_at IS NULL + expires_at > now().
  pgm.createIndex("customer_otp_codes", ["phone", "consumed_at"]);
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("customer_otp_codes");
};
