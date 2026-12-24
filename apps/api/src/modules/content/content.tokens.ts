export const CONTENT_TOKENS = {
  BannerRepository: Symbol("BannerRepository"),
  /** specs/merchandising.md #8: reuses Catalog's MediaStorage port/stand-in adapter class, not a second one. */
  MediaStorage: Symbol("ContentMediaStorage"),
  HomeLayoutRepository: Symbol("HomeLayoutRepository"),
} as const;
