import type { Metadata, Viewport } from "next";
import { jakarta, hindSiliguri, inter } from "./fonts";
import { AuthProvider } from "@/lib/auth-context";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_ADMIN_URL ?? "http://localhost:3100"
  ),
  title: { default: "Queen's Export Admin", template: "%s · Queen's Export Admin" },
  description: "Staff admin panel for Queen's Export — not for public use.",
  // This app has no public pages; keep it out of every search index.
  robots: { index: false, follow: false },
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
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
      data-theme="admin"
      className={`${jakarta.variable} ${hindSiliguri.variable} ${inter.variable}`}
    >
      <body className="bg-background font-sans text-foreground antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
