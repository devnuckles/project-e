"use client";

import Image from "next/image";
import Link from "next/link";
import { useSession } from "@/context/session-context";

// Minimal site chrome to host the login entry point and shop nav — a full
// storefront nav (search, cart, etc.) is later work (per queens-export-dev
// SKILL.md).
export function SiteHeader() {
  const { status, signOut } = useSession();

  return (
    <header className="border-b border-midnight/10 bg-white">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4">
        <Link
          href="/"
          className="flex min-h-[44px] items-center gap-2 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
          aria-label="Queen's Export home"
        >
          <Image src="/brand/logo-header-color.svg" alt="" width={132} height={38} priority />
        </Link>

        <nav aria-label="Shop" className="flex-1">
          <Link
            href="/products"
            className="flex min-h-[44px] items-center text-sm font-medium text-midnight transition hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
          >
            Shop
          </Link>
        </nav>

        <nav aria-label="Account">
          {status === "loading" ? (
            <span className="inline-block min-h-[44px] w-20 animate-pulse rounded bg-petal" aria-hidden="true" />
          ) : status === "authenticated" ? (
            <div className="flex items-center gap-4">
              <Link
                href="/account"
                className="flex min-h-[44px] items-center text-sm font-medium text-midnight transition hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
              >
                My account
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-midnight/70 transition hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/account/login"
              className="flex min-h-[44px] items-center rounded-md bg-deep-orchid px-4 text-sm font-medium text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
