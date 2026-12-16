import localFont from "next/font/local";
import { Inter } from "next/font/google";

// Jost and Cormorant Garamond Italic are custom brand files (variable fonts),
// not on Google Fonts in the exact cut used in the brand kit — load locally.
// Source: ../../../brand/brand-kit/08-brand-guidelines/fonts/
export const jost = localFont({
  src: "../fonts/Jost-Variable.ttf",
  variable: "--font-jost",
  weight: "100 900",
  display: "swap",
});

export const cormorant = localFont({
  src: "../fonts/CormorantGaramond-Italic-Variable.ttf",
  variable: "--font-cormorant",
  weight: "300 700",
  style: "italic",
  display: "swap",
});

export const hindSiliguri = localFont({
  src: "../fonts/HindSiliguri-SemiBold.ttf",
  variable: "--font-hind-siliguri",
  weight: "600",
  display: "swap",
});

export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});
