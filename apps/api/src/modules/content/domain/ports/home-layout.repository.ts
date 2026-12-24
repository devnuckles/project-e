import type { HomeLayoutProps, HomeLayoutSection } from "../home-layout.entity";

export interface HomeLayoutRepository {
  /** Returns the saved row, or null if nothing has ever been saved (caller applies DEFAULT_HOME_LAYOUT). */
  get(): Promise<HomeLayoutProps | null>;
  /** specs/home-layout.md #3: full replace of the whole ordered section array, never a partial merge. */
  replace(sections: readonly HomeLayoutSection[], updatedBy: string | null): Promise<HomeLayoutProps>;
}
