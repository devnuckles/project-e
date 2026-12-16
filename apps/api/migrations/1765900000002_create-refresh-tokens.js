/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  pgm.createTable("refresh_tokens", {
    // App-generated (crypto.randomUUID()) — see PgRefreshTokenRepository.
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    subject_type: { type: "text", notNull: true, check: "subject_type IN ('staff', 'customer')" },
    subject_id: { type: "text", notNull: true },
    token_hash: { type: "text", notNull: true, unique: true },
    family_id: { type: "uuid", notNull: true },
    issued_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    expires_at: { type: "timestamptz", notNull: true },
    revoked_at: { type: "timestamptz" },
    // Reuse-detection: a rotated token's successor, so a replayed (already
    // rotated) token can revoke its whole family — specs/auth.md, refresh
    // rotation.
    replaced_by: { type: "uuid", references: "refresh_tokens", onDelete: "set null" },
    user_agent: { type: "text" },
    ip: { type: "inet" },
  });

  pgm.createIndex("refresh_tokens", ["family_id"]);
  pgm.createIndex("refresh_tokens", ["subject_type", "subject_id"]);
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("refresh_tokens");
};
