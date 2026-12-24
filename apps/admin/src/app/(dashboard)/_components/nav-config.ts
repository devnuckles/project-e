import type { IconName } from "./icons";

export type NavItem = { href: string; label: string; icon: IconName };
export type NavGroup = { label: string; items: readonly NavItem[] };

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/", label: "Dashboard", icon: "home" },
      { href: "/reports/sales", label: "Reports", icon: "chart" },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/orders", label: "Orders", icon: "bag" },
      { href: "/customers/blocklist", label: "Blocklist", icon: "ban" },
      { href: "/settings/coupons", label: "Coupons", icon: "ticket" },
    ],
  },
  {
    label: "Catalog",
    items: [{ href: "/products", label: "Products", icon: "box" }],
  },
  {
    label: "Storefront",
    items: [
      { href: "/banners", label: "Banners", icon: "image" },
      { href: "/content/home-layout", label: "Home layout", icon: "layout" },
      { href: "/settings/theme", label: "Storefront theme", icon: "palette" },
    ],
  },
  {
    label: "Settings",
    items: [
      { href: "/settings/store", label: "Store & legal", icon: "store" },
      { href: "/settings/payments", label: "Payments", icon: "card" },
      { href: "/settings/couriers", label: "Couriers", icon: "truck" },
      { href: "/settings/delivery-zones", label: "Delivery zones", icon: "map" },
      { href: "/settings/shipping", label: "Shipping", icon: "package" },
      { href: "/settings/message-templates", label: "Message templates", icon: "message" },
      { href: "/settings/tracking", label: "Tracking", icon: "activity" },
      { href: "/staff", label: "Staff", icon: "users" },
      { href: "/feature-flags", label: "Feature flags", icon: "flag" },
    ],
  },
];

export const ACCOUNT_LINKS: readonly NavItem[] = [
  { href: "/releases", label: "Release notes", icon: "doc" },
  { href: "/settings/password", label: "Change password", icon: "key" },
];

const ALL_ITEMS = [...NAV_GROUPS.flatMap((group) => group.items), ...ACCOUNT_LINKS];

/** Longest-prefix match so detail pages (/orders/123) keep their section highlighted. */
export function activeNavItem(pathname: string): NavItem | undefined {
  return ALL_ITEMS.filter((item) =>
    item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`)
  ).sort((a, b) => b.href.length - a.href.length)[0];
}

export function pageTitleFor(pathname: string): string {
  if (pathname === "/products/new") return "New product";
  if (pathname === "/staff/new") return "Add staff";
  return activeNavItem(pathname)?.label ?? "Admin";
}
