import type { Config } from "tailwindcss";

// Brand tokens from ../../brand/brand-kit/08-brand-guidelines/colors.json.
// Shared Tailwind preset for every app (apps/web, apps/admin, ...) so the
// brand palette and type scale can only be defined in one place. Use these
// theme colours in components; never hardcode the hex values.
// A preset has no `content` of its own — each app supplies that.
export default {
  theme: {
    extend: {
      colors: {
        midnight: "#1E0B36",
        "deep-orchid": "#D61A7F",
        "orchid-pink": "#FF4FA3",
        violet: "#7C3AED",
        petal: "#FFF1F7",
        "wholesale-ink": "#12091F",
        "eid-plum": "#3B0B52",
        "eid-gold": "#F5C04A",
        // docs/design-system.md "Colours" — the brand guide never defined
        // status colours, so destructive actions used deep-orchid (the same
        // colour as a normal primary button). These three are the only
        // additions this preset makes beyond the brand kit's own palette.
        success: "#047857",
        "success-foreground": "#FFFFFF",
        warning: "#F5C04A",
        "warning-foreground": "#1E0B36",
        danger: "#DC2626",
        "danger-foreground": "#FFFFFF",
      },
      fontFamily: {
        heading: ["var(--font-jost)", "sans-serif"],
        editorial: ["var(--font-cormorant)", "serif"],
        body: ["var(--font-inter)", "sans-serif"],
        bangla: ["var(--font-hind-siliguri)", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Pick<Config, "theme" | "plugins">;
