"use client";

export default function ProductError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-sm flex-col items-center justify-center gap-4 px-4 text-center">
      <p role="alert" className="text-sm text-midnight">
        Something went wrong loading this product.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="min-h-[44px] rounded-md bg-deep-orchid px-4 text-sm font-semibold text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
      >
        Try again
      </button>
    </main>
  );
}
