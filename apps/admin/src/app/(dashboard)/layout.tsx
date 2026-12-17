"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { DashboardNav } from "./_components/dashboard-nav";

// Protects every route under this group (`/`, `/staff`, `/staff/new`,
// `/settings/password`, ...). `/login` and its sub-steps live outside this
// group on purpose, so they're reachable without a session. Waits for the
// silent-refresh attempt in AuthProvider to resolve before deciding whether
// to redirect.
//
// A shared header (DashboardNav) lives here rather than per-page, since
// every screen in this group benefits from the same two links — see
// specs/staff-management.md's "add a small nav" requirement.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  if (status === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-midnight px-6">
        <p className="font-heading text-sm tracking-wide text-petal/70">Loading your session…</p>
      </main>
    );
  }

  if (status === "unauthenticated") {
    // Redirect effect above will fire; render nothing in the meantime.
    return null;
  }

  return (
    <div className="min-h-screen bg-petal">
      <DashboardNav />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
