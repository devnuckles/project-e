import Image from "next/image";

// Placeholder landing page. Replace once specs/auth.md's staff login ships —
// every real route in this app sits behind that guard. See ../../AGENTS.md
// ("Never start a feature without a spec").
export default function AdminHomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-petal px-6 text-center">
      <Image
        src="/brand/logo-header-color.svg"
        alt="Queen's Export"
        width={220}
        height={64}
        priority
      />
      <h1 className="font-heading text-2xl text-midnight">
        The admin panel is being built.
      </h1>
      <p className="max-w-md text-sm text-midnight/70">
        This page is a placeholder from the project scaffold. Staff login
        lands once the Identity bounded context in <code>apps/api</code>
        ships, per <code>specs/auth.md</code>.
      </p>
    </main>
  );
}
