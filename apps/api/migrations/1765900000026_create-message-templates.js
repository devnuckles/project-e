/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/**
 * specs/store-settings.md "Data and API" — sparse override rows, one per
 * registry key x allowed-channel x language combination an Owner/Manager has
 * actually saved (MESSAGE_TEMPLATE_REGISTRY defines which combinations are
 * legal; enforced in the application layer, same precedent as
 * feature_flags/payment_credentials). `channel`/`language` get a DB CHECK
 * too, unlike `key` — a small, genuinely fixed enum, same precedent as
 * courier_district_defaults' `courier` column.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.createTable("message_templates", {
    key: { type: "text", notNull: true },
    channel: { type: "text", notNull: true, check: "channel IN ('sms', 'whatsapp', 'email')" },
    language: { type: "text", notNull: true, check: "language IN ('bn', 'en')" },
    body: { type: "text", notNull: true, default: "" },
    active: { type: "boolean", notNull: true, default: false },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_by: { type: "text" },
  });
  pgm.addConstraint("message_templates", "message_templates_pkey", {
    primaryKey: ["key", "channel", "language"],
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("message_templates");
};
