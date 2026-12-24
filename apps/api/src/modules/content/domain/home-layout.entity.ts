import { HOME_SECTION_REGISTRY } from "./home-section-registry";

export interface HomeLayoutSection {
  readonly key: string;
  readonly enabled: boolean;
}

export interface HomeLayoutProps {
  /** Ordered: array order IS section order (specs/home-layout.md #3). */
  readonly sections: readonly HomeLayoutSection[];
  readonly updatedAt: Date | null;
  readonly updatedBy: string | null;
}

/**
 * specs/home-layout.md #2: nothing-ever-saved state — the full registry, in
 * registry order, every section enabled. Today's hardcoded home page
 * behaviour, unchanged until an Owner/Manager/Content-editor saves a change.
 */
export const DEFAULT_HOME_LAYOUT: HomeLayoutProps = {
  sections: HOME_SECTION_REGISTRY.map((section) => ({ key: section.key, enabled: true })),
  updatedAt: null,
  updatedBy: null,
};
