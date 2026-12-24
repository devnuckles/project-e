"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import { Icon } from "./icons";
import { ACCOUNT_LINKS, NAV_GROUPS, activeNavItem, pageTitleFor } from "./nav-config";

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  manager: "Manager",
  order_desk: "Order desk",
  packer: "Packer",
  support: "Support",
  content_editor: "Content editor",
};

function roleFromToken(token: string | null): string | null {
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/"))) as { role?: string };
    return payload.role ? (ROLE_LABEL[payload.role] ?? payload.role) : null;
  } catch {
    return null;
  }
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => setDrawerOpen(false), [pathname]);

  const drawerRef = useRef<HTMLElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);

  // Drawer: Esc closes, Tab is trapped inside, focus moves in on open and
  // back to the hamburger on close; body scroll is locked while open.
  useEffect(() => {
    if (!drawerOpen) return;
    const drawer = drawerRef.current;
    const focusables = () =>
      Array.from(drawer?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? []);
    focusables()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    const opener = openerRef.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, [drawerOpen]);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-card lg:flex">
        <SidebarContent pathname={pathname} />
      </aside>

      {/* Always mounted so it can slide out as well as in (enter 250ms ease-out, exit 150ms ease-in). */}
      <div
        className={`fixed inset-0 z-50 lg:hidden ${drawerOpen ? "" : "pointer-events-none"}`}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        aria-hidden={!drawerOpen}
        inert={!drawerOpen}
      >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close navigation"
            className={`absolute inset-0 bg-inverse/50 transition-opacity ${drawerOpen ? "opacity-100 duration-[250ms] ease-out" : "opacity-0 duration-150 ease-in"}`}
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            ref={drawerRef}
            className={`absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-card shadow-xl transition-transform ${
              drawerOpen ? "translate-x-0 duration-[250ms] ease-out" : "-translate-x-full duration-150 ease-in"
            }`}
          >
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Icon name="close" />
            </button>
            <SidebarContent pathname={pathname} />
          </aside>
      </div>

      <div className="lg:pl-60">
        <Topbar title={pageTitleFor(pathname)} onOpenNav={() => setDrawerOpen(true)} openerRef={openerRef} />
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function SidebarContent({ pathname }: { pathname: string }) {
  const active = activeNavItem(pathname);
  return (
    <>
      <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
        <Link href="/" className="rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand SVG */}
          <img src="/brand/logo-header-color.svg" alt="Queen's Export admin" className="h-7 w-auto" />
        </Link>
      </div>
      <nav aria-label="Main" className="scrollbar-none flex-1 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="px-3 pb-1.5 text-xs font-medium text-muted-foreground">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = active?.href === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-[40px] items-center gap-3 rounded-lg px-3 text-sm transition-[background-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${
                        isActive
                          ? "bg-foreground/[0.07] font-medium text-foreground"
                          : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"
                      }`}
                    >
                      <Icon name={item.icon} className="h-4 w-4" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}

function Topbar({
  title,
  onOpenNav,
  openerRef,
}: {
  title: string;
  onOpenNav: () => void;
  openerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button
        ref={openerRef}
        type="button"
        aria-label="Open navigation"
        onClick={onOpenNav}
        className="-ml-1 inline-flex h-11 w-11 items-center justify-center rounded-lg text-foreground transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring lg:hidden"
      >
        <Icon name="menu" />
      </button>
      <p className="min-w-0 flex-1 truncate font-heading text-base font-semibold text-foreground">{title}</p>
      <UserMenu />
    </header>
  );
}

function UserMenu() {
  const { signOut, accessToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const role = roleFromToken(accessToken);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-inverse text-xs font-semibold text-inverse-foreground">
          {(role ?? "A").charAt(0)}
        </span>
        <span className="hidden sm:inline">{role ?? "Account"}</span>
        <Icon name="chevronDown" className="h-4 w-4 text-muted-foreground" />
      </button>
      <div
          role="menu"
          aria-hidden={!open}
          inert={!open}
          className={`absolute right-0 mt-2 w-56 origin-top-right overflow-hidden rounded-xl bg-card py-1 shadow-lg ring-1 ring-foreground/10 transition-[opacity,transform] ${
            open ? "translate-y-0 opacity-100 duration-200 ease-out" : "pointer-events-none -translate-y-1 opacity-0 duration-150 ease-in"
          }`}
        >
          {ACCOUNT_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-[40px] items-center gap-3 px-3 text-sm text-foreground hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
            >
              <Icon name={item.icon} className="h-4 w-4 text-muted-foreground" />
              {item.label}
            </Link>
          ))}
          <div className="my-1 border-t border-border" />
          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            disabled={signingOut}
            className="flex min-h-[40px] w-full items-center gap-3 px-3 text-left text-sm text-destructive hover:bg-destructive/10 focus-visible:bg-destructive/10 focus-visible:outline-none disabled:opacity-50"
          >
            <Icon name="logout" className="h-4 w-4" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
    </div>
  );
}
