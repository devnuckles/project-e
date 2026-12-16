/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // Case-insensitive email matching (specs/auth.md: login identifier lookup
  // must not depend on the caller's casing).
  pgm.createExtension("citext", { ifNotExists: true });

  pgm.createTable("staff_accounts", {
    // App-generated (crypto.randomUUID()), not db-generated — see
    // PgStaffAccountRepository, which always inserts an explicit id.
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    email: { type: "citext", unique: true },
    phone: { type: "text", unique: true },
    password_hash: { type: "text", notNull: true },
    role: {
      type: "text",
      notNull: true,
      check: "role IN ('owner', 'manager', 'order_desk', 'packer', 'support', 'content_editor')",
    },
    totp_secret_encrypted: { type: "text" },
    totp_enabled: { type: "boolean", notNull: true, default: false },
    backup_code_hashes: { type: "text[]", notNull: true, default: pgm.func("'{}'::text[]") },
    token_version: { type: "integer", notNull: true, default: 1 },
    active: { type: "boolean", notNull: true, default: true },
    must_reenroll_totp: { type: "boolean", notNull: true, default: false },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  // Exactly one of email/phone could both be null, but at least the role's
  // mandatory-2FA check in specs/auth.md assumes a staff member is reachable
  // by at least one identifier — enforced in the application layer, not here,
  // since "at least one of two nullable columns" needs a CHECK, not a
  // NOT NULL, and that's easiest to read in code than in SQL.
  pgm.sql("ALTER TABLE staff_accounts ADD CONSTRAINT staff_accounts_identifier_chk CHECK (email IS NOT NULL OR phone IS NOT NULL)");
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("staff_accounts");
};
