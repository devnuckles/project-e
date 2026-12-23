/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/**
 * Bug found via a real end-to-end test against a real Postgres database
 * (apps/e2e): `PlaceOrder` (ordering/application/place-order.ts) calls
 * `tx.coupons.tryRedeem(...)` — which inserts a `coupon_redemptions` row
 * referencing `order_id` — *before* that same transaction inserts the
 * `orders` row itself (it needs to know whether redemption won its race
 * before it can finalize the order's `couponCode`/`discountPoisha`/
 * `totalPoisha`). With the default immediately-checked foreign key from
 * 1765900000022_create-coupons.js, every real coupon redemption 500s with
 * "insert or update on table \"coupon_redemptions\" violates foreign key
 * constraint \"coupon_redemptions_order_id_fkey\"" — invisible to the
 * existing unit tests, which exercise this against in-memory fakes with no
 * real FK enforcement at all.
 *
 * Reordering the application code (insert the order first, redemption
 * second) would require inserting a not-yet-fully-priced order and
 * patching it afterwards — a bigger, riskier change than the actual
 * mismatch here, which is purely about *when* the FK is checked. Making the
 * constraint DEFERRABLE INITIALLY DEFERRED defers that check to transaction
 * commit, by which point the `orders` row exists — exactly Postgres's
 * built-in mechanism for this "child row references a parent inserted
 * later in the same transaction" shape, with no change to row-level
 * semantics (still RESTRICT, still NOT NULL) outside of transactions.
 */
exports.up = (pgm) => {
  pgm.sql(
    `ALTER TABLE coupon_redemptions
       ALTER CONSTRAINT coupon_redemptions_order_id_fkey
       DEFERRABLE INITIALLY DEFERRED`
  );
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.sql(
    `ALTER TABLE coupon_redemptions
       ALTER CONSTRAINT coupon_redemptions_order_id_fkey
       NOT DEFERRABLE`
  );
};
