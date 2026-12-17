import Link from "next/link";

export default function ProductNotFound() {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-sm flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-heading text-xl text-midnight">Product not found</h1>
      <p className="text-sm text-midnight/70">This item may have sold out for good or moved.</p>
      <Link
        href="/products"
        className="flex min-h-[44px] items-center rounded-md bg-deep-orchid px-4 text-sm font-semibold text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
      >
        Back to shop
      </Link>
    </main>
  );
}
