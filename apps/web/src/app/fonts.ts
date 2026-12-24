import { Hind_Siliguri, Inter, Plus_Jakarta_Sans } from "next/font/google";

// docs/design-system.md "Type". next/font/google self-hosts and subsets these
// at build time, so no request goes to Google from the browser.
export const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Bangla glyphs only; both font stacks fall back to it automatically. Not
// preloaded so English-only pages don't pay for it.
export const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
  preload: false,
});
