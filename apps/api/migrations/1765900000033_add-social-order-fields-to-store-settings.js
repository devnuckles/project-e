/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/**
 * specs/social-order-buttons.md "Data and API" — the two storefront-facing
 * contact handles behind the product page's "Order on WhatsApp"/"Order on
 * Messenger" buttons (PRD "Product page: Order buttons ... with the product
 * and size pre-filled"). Nullable: both buttons simply don't render on the
 * storefront until an Owner/Manager fills them in, same "hide until
 * configured" precedent as the rest of this table's optional fields.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.addColumns("store_settings", {
    whatsapp_number: { type: "text" },
    facebook_page_username: { type: "text" },
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropColumns("store_settings", ["whatsapp_number", "facebook_page_username"]);
};
