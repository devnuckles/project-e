import type { Metadata, Viewport } from "next";
import { jost, cormorant, hindSiliguri, inter } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ),
  title: { default: "Queen's Export", template: "%s · Queen's Export" },
  description:
    "Export-quality women's wear from Bangladesh — jeans, palazzo, tees, shirts and tops, QC-passed and cash-on-delivery.",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    images: ["/brand/og-image-1200x630.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#1E0B36",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${jost.variable} ${cormorant.variable} ${hindSiliguri.variable} ${inter.variable}`}
    >
      <body className="font-body">{children}</body>
    </html>
  );
}
