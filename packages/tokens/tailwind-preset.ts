import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";
import { ADMIN_THEME, STOREFRONT_THEMES, TOKEN_NAMES, type Theme } from "./themes";

// Shared Tailwind preset for apps/web and apps/admin (docs/design-system.md).
// Colours are semantic CSS variables (`bg-primary`, `text-muted-foreground`);
// themes.ts holds each theme's values. `:root` is the default storefront
// theme, `[data-theme="..."]` on <html> switches it. A preset has no
// `content` of its own — each app supplies that.

function channels(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

function cssVars(theme: Theme): Record<string, string> {
  return Object.fromEntries(TOKEN_NAMES.map((name) => [`--${name}`, channels(theme[name])]));
}

const color = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const themeBase = plugin(({ addBase }) => {
  addBase({
    ":root": cssVars(STOREFRONT_THEMES["queens-classic"]),
    ...Object.fromEntries(
      Object.entries(STOREFRONT_THEMES).map(([key, theme]) => [`[data-theme="${key}"]`, cssVars(theme)])
    ),
    '[data-theme="admin"]': cssVars(ADMIN_THEME),
  });
});

export default {
  theme: {
    extend: {
      colors: {
        background: color("background"),
        foreground: color("foreground"),
        card: { DEFAULT: color("card"), foreground: color("card-foreground") },
        muted: { DEFAULT: color("muted"), foreground: color("muted-foreground") },
        border: color("border"),
        input: color("input"),
        ring: color("ring"),
        primary: {
          DEFAULT: color("primary"),
          hover: color("primary-hover"),
          foreground: color("primary-foreground"),
        },
        secondary: { DEFAULT: color("secondary"), foreground: color("secondary-foreground") },
        accent: { DEFAULT: color("accent"), foreground: color("accent-foreground") },
        inverse: { DEFAULT: color("inverse"), foreground: color("inverse-foreground") },
        destructive: { DEFAULT: color("destructive"), foreground: color("destructive-foreground") },
        success: { DEFAULT: color("success"), foreground: color("success-foreground") },
        warning: { DEFAULT: color("warning"), foreground: color("warning-foreground") },
        // Legacy brand-named classes, kept only until the semantic migration
        // finishes; remove once nothing references them.
        midnight: "#1E0B36",
        "deep-orchid": "#D61A7F",
        "orchid-pink": "#FF4FA3",
        violet: "#7C3AED",
        petal: "#FFF1F7",
        "eid-plum": "#3B0B52",
        "eid-gold": "#F5C04A",
        danger: { DEFAULT: color("destructive"), foreground: color("destructive-foreground") },
      },
      fontFamily: {
        heading: ["var(--font-jakarta)", "var(--font-hind-siliguri)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "var(--font-hind-siliguri)", "system-ui", "sans-serif"],
        body: ["var(--font-inter)", "var(--font-hind-siliguri)", "system-ui", "sans-serif"],
        bangla: ["var(--font-hind-siliguri)", "var(--font-inter)", "sans-serif"],
        // Legacy alias; Cormorant is no longer part of the UI type set.
        editorial: ["var(--font-jakarta)", "sans-serif"],
      },
    },
  },
  plugins: [themeBase],
} satisfies Pick<Config, "theme" | "plugins">;
