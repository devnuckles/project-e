import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "bg-deep-orchid text-white hover:bg-deep-orchid/90",
  secondary: "border border-deep-orchid text-deep-orchid hover:bg-petal",
  ghost: "text-midnight hover:text-deep-orchid",
};

const BASE_CLASSES =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-6 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-50";

/** docs/design-system.md — the storefront's one button primitive, three variants. Never hand-roll button classes outside this file. */
export function Button({
  variant = "primary",
  className = "",
  ...rest
}: { variant?: Variant } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...rest} className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`} />;
}

/** Same visual language as `Button`, for a navigational action (an `<a>`/`next/link`, not a form submit). */
export function LinkButton({
  variant = "primary",
  href,
  children,
  className = "",
  ...rest
}: { variant?: Variant; href: string; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <Link href={href} {...rest} className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`}>
      {children}
    </Link>
  );
}
