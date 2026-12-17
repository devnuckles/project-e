import Image from "next/image";
import { Panel } from "./_components/ui";

// Placeholder authenticated home page. Nav (DashboardNav, in the layout)
// already links to /staff and /settings/password, so this page just needs
// to exist as the "/" landing spot. No client-side state here anymore
// (sign-out lives in the shared nav) — a plain server component.
export default function AdminHomePage() {
  return (
    <Panel>
      <div className="flex flex-col items-center gap-6 text-center">
        <Image src="/brand/logo-header-color.svg" alt="Queen's Export" width={220} height={64} priority />
        <h1 className="font-heading text-2xl text-midnight">You&apos;re logged in.</h1>
        <p className="max-w-md text-sm text-midnight/70">
          Manage your team under Staff, or change your own password under Change password, using the nav above.
        </p>
      </div>
    </Panel>
  );
}
