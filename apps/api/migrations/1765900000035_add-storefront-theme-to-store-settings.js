/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/**
 * docs/ui-improvement-plan.md decision 6: the owner picks the storefront's
 * theme in admin Settings. Keys must match STOREFRONT_THEME_KEYS in
 * src/modules/store-settings/domain/storefront-theme-registry.ts and
 * STOREFRONT_THEMES in packages/tokens/themes.ts.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.addColumns("store_settings", {
    storefront_theme: { type: "text", notNull: true, default: "queens-classic" },
  });
  pgm.addConstraint("store_settings", "store_settings_storefront_theme_check", {
    check: "storefront_theme IN ('queens-classic', 'clean-neutral', 'eid-festive')",
  });
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropConstraint("store_settings", "store_settings_storefront_theme_check");
  pgm.dropColumns("store_settings", ["storefront_theme"]);
};
