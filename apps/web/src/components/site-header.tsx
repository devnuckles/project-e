"use client";

import Image from "next/image";
import Link from "next/link";
import { useSession } from "@/context/session-context";
import { useCart } from "@/context/cart-context";
import { Container } from "./ui/container";

// Site chrome hosting the shop/cart nav and the login entry point.
export function SiteHeader() {
  const { status, signOut } = useSession();
  const { itemCount } = useCart();

  return (
    <header className="border-b border-midnight/10 bg-white">
      <Container className="flex h-16 items-center justify-between gap-4">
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

        <Link
          href="/cart"
          aria-label={`Cart, ${itemCount} item${itemCount === 1 ? "" : "s"}`}
          className="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-midnight transition hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 7h12l-1 13H7L6 7Z" />
            <path d="M9 7V6a3 3 0 0 1 6 0v1" />
          </svg>
          {itemCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute right-0 top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-deep-orchid px-1 text-[11px] font-semibold text-white"
            >
              {itemCount > 99 ? "99+" : itemCount}
            </span>
          ) : null}
        </Link>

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
      </Container>
    </header>
  );
}
