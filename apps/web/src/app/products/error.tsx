"use client";

// Last-resort boundary for an unexpected render error (not the normal fetch
// failure path, which the page itself renders inline — see page.tsx).
export default function ProductsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-sm flex-col items-center justify-center gap-4 px-4 text-center">
      <p role="alert" className="text-sm text-midnight">
        Something went wrong loading the shop.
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
