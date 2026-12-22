/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("captcha_challenges", {
    // App-generated (crypto.randomUUID()) — see PgCaptchaChallengeRepository.
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    code_hash: { type: "text", notNull: true },
    expires_at: { type: "timestamptz", notNull: true },
    consumed_at: { type: "timestamptz" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  // Cleans up/looks up short-lived rows by expiry.
  pgm.createIndex("captcha_challenges", ["expires_at"]);
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("captcha_challenges");
};
