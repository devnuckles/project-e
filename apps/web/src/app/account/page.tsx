"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/context/session-context";

// Placeholder account landing spot. Order history, saved addresses and
// wishlist are R2 (out of scope here) — see docs/PRD.md and specs/auth.md.
export default function AccountPage() {
  const router = useRouter();
  const { status, signOut } = useSession();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/account/login");
    }
  }, [status, router]);

  if (status !== "authenticated") {
    return (
      <main className="flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-sm text-midnight/60" aria-live="polite">
          Loading your account…
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-sm flex-col items-center gap-6 px-4 py-16 text-center">
      <h1 className="font-heading text-2xl text-midnight">You&rsquo;re signed in</h1>
      <p className="text-sm text-midnight/70">
        Order history, saved addresses and your wishlist are coming soon.
      </p>
      <button
        type="button"
        onClick={() => void signOut()}
        className="min-h-[44px] rounded-md border border-midnight/20 px-6 text-sm font-medium text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
      >
        Sign out
      </button>
    </main>
  );
}
