import type { Config } from "tailwindcss";
import tokensPreset from "@queens-export/tokens";

// Brand palette and fonts live once in packages/tokens; this app only adds
// its own `content` globs. See packages/tokens/tailwind-preset.ts.
export default {
  presets: [tokensPreset],
  content: ["./src/**/*.{ts,tsx}"],
} satisfies Config;
