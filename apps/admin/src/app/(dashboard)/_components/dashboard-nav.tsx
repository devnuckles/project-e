"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";

// Minimal shared header for the whole (dashboard) group — chosen over
// per-page links (e.g. only on the placeholder home page) because every new
// screen (staff list, create form, change-password) benefits from the same
// two links and a visible "where am I" state, and it's one small component
// rather than repeating a links block on each page.
const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/orders", label: "Orders" },
  { href: "/customers/blocklist", label: "Blocklist" },
  { href: "/products", label: "Products" },
  { href: "/banners", label: "Banners" },
  { href: "/content/home-layout", label: "Home layout" },
  { href: "/reports/sales", label: "Reports" },
  { href: "/staff", label: "Staff" },
  { href: "/settings/store", label: "Store & legal" },
  { href: "/settings/couriers", label: "Couriers" },
  { href: "/settings/delivery-zones", label: "Delivery zones" },
  { href: "/settings/shipping", label: "Shipping" },
  { href: "/settings/coupons", label: "Coupons" },
  { href: "/settings/payments", label: "Payments" },
  { href: "/settings/message-templates", label: "Message templates" },
  { href: "/settings/tracking", label: "Tracking" },
  { href: "/releases", label: "Release notes" },
  { href: "/feature-flags", label: "Feature flags" },
  { href: "/settings/password", label: "Change password" },
] as const;

export function DashboardNav() {
  const pathname = usePathname();
  const { signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    // AuthProvider flips status to "unauthenticated"; the (dashboard) layout
    // redirects to /login on the next render.
  }

  return (
    <header className="border-b border-midnight/10 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <nav aria-label="Dashboard" className="flex flex-wrap gap-2">
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 font-heading text-sm tracking-wide transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid ${
                  active ? "bg-deep-orchid text-white" : "text-midnight hover:bg-petal"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="min-h-[44px] rounded-lg border border-midnight/20 px-4 py-2 font-heading text-sm tracking-wide text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-50"
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </header>
  );
}
