import Image from "next/image";

// Placeholder home page. Replace once specs/home.md exists — see ../../AGENTS.md
// ("Never start a feature without a spec").
export default function HomePage() {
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
        The storefront is being built.
      </h1>
      <p className="max-w-md text-sm text-midnight/70">
        This page is a placeholder from the project scaffold. Real pages land
        once <code>docs/TRD.md</code>, <code>docs/design-system.md</code> and
        the R1 specs are written.
      </p>
    </main>
  );
}
