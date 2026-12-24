export interface HomeSectionDefinition {
  readonly key: string;
  readonly label: string;
}

/**
 * specs/home-layout.md #1: a fixed, code-defined registry of every section
 * the home page can render — a section only exists once it's listed here,
 * same "closed set of keys" precedent as FEATURE_FLAG_REGISTRY/
 * CREDENTIAL_REGISTRY. Order here is the default order (PRD "Home page":
 * current drop, six categories, a trust strip, new arrivals and best
 * sellers).
 */
export const HOME_SECTION_REGISTRY: readonly HomeSectionDefinition[] = [
  { key: "hero", label: "Hero / current drop" },
  { key: "trust_strip", label: "Trust strip" },
  { key: "categories", label: "Category grid" },
  { key: "new_arrivals", label: "New arrivals rail" },
  { key: "best_sellers", label: "Best sellers rail" },
];

export const HOME_SECTION_KEYS: readonly string[] = HOME_SECTION_REGISTRY.map((section) => section.key);
