// Semantic theme tokens (docs/design-system.md). Components only ever use
// these role names; a theme is just a set of values for them. Storefront
// themes are picked by the owner in admin Settings; "admin" is the admin
// panel's own fixed theme.

export const TOKEN_NAMES = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "muted",
  "muted-foreground",
  "border",
  "input",
  "ring",
  "primary",
  "primary-hover",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "accent",
  "accent-foreground",
  "inverse",
  "inverse-foreground",
  "destructive",
  "destructive-foreground",
  "success",
  "success-foreground",
  "warning",
  "warning-foreground",
] as const;

export type TokenName = (typeof TOKEN_NAMES)[number];
export type Theme = Record<TokenName, string>;

const STATUS = {
  destructive: "#DC2626",
  "destructive-foreground": "#FFFFFF",
  success: "#047857",
  "success-foreground": "#FFFFFF",
  warning: "#F5C04A",
  "warning-foreground": "#1E0B36",
} as const;

// Brand palette (brand/brand-kit/08-brand-guidelines/colors.json), used as
// accents on a neutral base: deep orchid only on primary actions.
const queensClassic: Theme = {
  background: "#FFFFFF",
  foreground: "#1E0B36",
  card: "#FFFFFF",
  "card-foreground": "#1E0B36",
  muted: "#F7F5FA",
  "muted-foreground": "#5F5670",
  border: "#E9E5EE",
  input: "#DDD7E5",
  ring: "#D61A7F",
  primary: "#D61A7F",
  "primary-hover": "#B8126B",
  "primary-foreground": "#FFFFFF",
  secondary: "#F7F5FA",
  "secondary-foreground": "#1E0B36",
  accent: "#FFF1F7",
  "accent-foreground": "#1E0B36",
  inverse: "#1E0B36",
  "inverse-foreground": "#FFFFFF",
  ...STATUS,
};

const cleanNeutral: Theme = {
  background: "#FFFFFF",
  foreground: "#18181B",
  card: "#FFFFFF",
  "card-foreground": "#18181B",
  muted: "#F4F4F5",
  "muted-foreground": "#52525B",
  border: "#E4E4E7",
  input: "#D4D4D8",
  ring: "#1E0B36",
  primary: "#1E0B36",
  "primary-hover": "#34195A",
  "primary-foreground": "#FFFFFF",
  secondary: "#F4F4F5",
  "secondary-foreground": "#18181B",
  accent: "#F4F4F5",
  "accent-foreground": "#18181B",
  inverse: "#18181B",
  "inverse-foreground": "#FFFFFF",
  ...STATUS,
};

// Campaign palette from the brand kit (eid-plum, eid-gold).
const eidFestive: Theme = {
  background: "#FFFCF5",
  foreground: "#2B083D",
  card: "#FFFFFF",
  "card-foreground": "#2B083D",
  muted: "#FAF3E6",
  "muted-foreground": "#65546E",
  border: "#ECE2D2",
  input: "#E0D3BE",
  ring: "#3B0B52",
  primary: "#3B0B52",
  "primary-hover": "#521A6E",
  "primary-foreground": "#FFFFFF",
  secondary: "#FAF3E6",
  "secondary-foreground": "#2B083D",
  accent: "#F5C04A",
  "accent-foreground": "#2B083D",
  inverse: "#3B0B52",
  "inverse-foreground": "#FFF1D6",
  ...STATUS,
};

const admin: Theme = {
  background: "#F6F6F8",
  foreground: "#18181B",
  card: "#FFFFFF",
  "card-foreground": "#18181B",
  muted: "#F4F4F5",
  "muted-foreground": "#52525B",
  border: "#E4E4E7",
  input: "#D4D4D8",
  ring: "#D61A7F",
  primary: "#D61A7F",
  "primary-hover": "#B8126B",
  "primary-foreground": "#FFFFFF",
  secondary: "#F4F4F5",
  "secondary-foreground": "#18181B",
  accent: "#FFF1F7",
  "accent-foreground": "#1E0B36",
  inverse: "#1E0B36",
  "inverse-foreground": "#FFFFFF",
  ...STATUS,
};

export const STOREFRONT_THEMES = {
  "queens-classic": queensClassic,
  "clean-neutral": cleanNeutral,
  "eid-festive": eidFestive,
} as const;

export type StorefrontThemeKey = keyof typeof STOREFRONT_THEMES;
export const DEFAULT_STOREFRONT_THEME: StorefrontThemeKey = "queens-classic";
export const ADMIN_THEME = admin;
