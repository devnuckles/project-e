"use client";

import { useState } from "react";
import Image from "next/image";
import { useAuth } from "@/lib/auth-context";

// Placeholder authenticated home page. Real admin screens (products, orders,
// staff management) are out of scope here — see specs/auth.md and the
// staff-login-flow task for what this page is standing in for.
export default function AdminHomePage() {
  const { signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    // AuthProvider flips status to "unauthenticated"; the (dashboard) layout
    // redirects to /login on the next render.
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-petal px-6 text-center">
      <Image
        src="/brand/logo-header-color.svg"
        alt="Queen's Export"
        width={220}
        height={64}
        priority
      />
      <h1 className="font-heading text-2xl text-midnight">You&apos;re logged in.</h1>
      <p className="max-w-md text-sm text-midnight/70">
        This is a placeholder dashboard. Product, order and staff management screens are not
        built yet.
      </p>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="min-h-[44px] rounded-lg bg-deep-orchid px-6 py-3 font-heading text-sm tracking-wide text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:opacity-50"
      >
        {signingOut ? "Signing out…" : "Sign out"}
      </button>
    </main>
  );
}
