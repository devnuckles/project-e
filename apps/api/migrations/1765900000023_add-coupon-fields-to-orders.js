/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/checkout.md #18 / specs/coupons.md "Data and API": the coupon
  // applied at order-creation time, frozen on the order row — editing or
  // deactivating a coupon later never changes an already-placed order's
  // stored discount (coupons.md #8). Kept as its own migration, after
  // coupons exists, rather than folded into 1765900000021 (the delivery-
  // charge one) or 1765900000022 (coupons itself) — it depends on both
  // being in place first and is logically "ordering's own column addition,"
  // not part of either of those tables' own definitions.
  pgm.addColumns("orders", {
    coupon_code: { type: "text" },
    discount_poisha: { type: "integer", notNull: true, default: 0, check: "discount_poisha >= 0" },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropColumns("orders", ["coupon_code", "discount_poisha"]);
};
