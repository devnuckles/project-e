/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/coupons.md "Data and API". code is stored uppercased (application
  // layer normalizes before every read/write) and is the unique lookup key.
  pgm.createTable("coupons", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    code: { type: "text", notNull: true },
    type: { type: "text", notNull: true, check: "type IN ('percent', 'fixed')" },
    // #1: percent (1-100) or a positive poisha amount, depending on `type` —
    // a single CHECK can't express "depends on another column" cleanly, so
    // the range/positivity rule is enforced in the application layer
    // (ValidateCoupon/CreateCoupon/UpdateCoupon), same precedent as
    // products.status's sibling scheduled_publish_at not being CHECK-tied to
    // status itself.
    value_poisha_or_percent: { type: "integer", notNull: true, check: "value_poisha_or_percent > 0" },
    min_order_poisha: { type: "integer", check: "min_order_poisha IS NULL OR min_order_poisha >= 0" },
    max_uses_total: { type: "integer", check: "max_uses_total IS NULL OR max_uses_total > 0" },
    uses_total: { type: "integer", notNull: true, default: 0, check: "uses_total >= 0" },
    max_uses_per_customer: { type: "integer", check: "max_uses_per_customer IS NULL OR max_uses_per_customer > 0" },
    valid_from: { type: "timestamptz" },
    valid_until: { type: "timestamptz" },
    scope: { type: "text", notNull: true, default: "all", check: "scope IN ('all', 'category', 'product')" },
    scope_ids: { type: "text[]", notNull: true, default: "{}" },
    active: { type: "boolean", notNull: true, default: true },
    created_by: { type: "text" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  // #2: code unique, case-insensitive — stored already-uppercased by the
  // application, so a plain unique index is sufficient (no need for a
  // functional lower()/upper() index since there's exactly one casing ever
  // written).
  pgm.addConstraint("coupons", "coupons_code_unique", { unique: ["code"] });

  // #2 (backs max_uses_per_customer without scanning orders): one row per
  // successful redemption. No unique constraint on (coupon_id,
  // customer_phone) per the spec — max_uses_per_customer can exceed 1.
  pgm.createTable("coupon_redemptions", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    coupon_id: { type: "uuid", notNull: true, references: "coupons", onDelete: "RESTRICT" },
    customer_phone: { type: "text", notNull: true },
    order_id: { type: "uuid", notNull: true, references: "orders", onDelete: "RESTRICT" },
    redeemed_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("coupon_redemptions", ["coupon_id", "customer_phone"]);
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("coupon_redemptions");
  pgm.dropTable("coupons");
};
