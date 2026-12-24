import type { Metadata, Viewport } from "next";
import { jakarta, hindSiliguri, inter } from "./fonts";
import { getStorefrontTheme } from "@/lib/storefront-theme";
import { SessionProvider } from "@/context/session-context";
import { CartProvider } from "@/context/cart-context";
import { Analytics } from "@/components/analytics";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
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

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const theme = await getStorefrontTheme();
  return (
    <html
      lang="en"
      data-theme={theme}
      className={`${jakarta.variable} ${hindSiliguri.variable} ${inter.variable}`}
    >
      <body className="bg-background font-sans text-foreground antialiased">
        <Analytics />
        <SessionProvider>
          <CartProvider>
            <div className="flex min-h-screen flex-col">
              <SiteHeader />
              <div className="flex-1">{children}</div>
              <SiteFooter />
            </div>
          </CartProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
