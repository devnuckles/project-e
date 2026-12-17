"use client";

import { useMemo, useState } from "react";
import { formatTaka } from "@queens-export/shared";
import type { ProductVariant } from "@/lib/catalog-api";

/**
 * The one genuinely interactive piece of the product page (colour/size
 * selection) — everything else on the page is a Server Component.
 *
 * Stock per variant comes from the API as `stockStatus`:
 * "in_stock" | "sold_out" | "unknown" (catalog-read-models.ts `toStockStatus`,
 * a live join against Inventory — which isn't built yet, so every variant
 * reads "unknown" from today's stand-in adapter). There is no numeric
 * available count in this response, so there's no signal to compute a "low
 * stock" tier from. This renders exactly the three states the contract
 * gives us: sold out (struck through, disabled), in stock (normal,
 * selectable) and unknown (selectable — fails open, same as the backend's
 * own comment — with a small disclosure note).
 *
 * No real "add to cart": this pass is browse/discover only (explicit scope
 * boundary), so the button below is honestly disabled rather than a dead
 * click.
 */
export function VariantSelector({ variants }: { variants: readonly ProductVariant[] }) {
  const colours = useMemo(() => Array.from(new Set(variants.map((v) => v.colour))), [variants]);
  const [selectedColour, setSelectedColour] = useState<string | undefined>(colours[0]);
  const [selectedSize, setSelectedSize] = useState<string | undefined>(undefined);

  const sizesForColour = useMemo(
    () => variants.filter((v) => v.colour === selectedColour),
    [variants, selectedColour]
  );

  const selectedVariant = useMemo(
    () => sizesForColour.find((v) => v.size === selectedSize),
    [sizesForColour, selectedSize]
  );

  const prices = variants.map((v) => v.pricePoisha);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const priceLabel = selectedVariant
    ? formatTaka(selectedVariant.pricePoisha)
    : min === max
      ? formatTaka(min)
      : `${formatTaka(min)}–${formatTaka(max)}`;

  return (
    <div className="flex flex-col gap-4">
      <p className="font-heading text-xl text-midnight">{priceLabel}</p>

      {colours.length > 1 ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-midnight">Colour</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Colour">
            {colours.map((colour) => (
              <button
                key={colour}
                type="button"
                aria-pressed={selectedColour === colour}
                onClick={() => {
                  setSelectedColour(colour);
                  setSelectedSize(undefined);
                }}
                className={`min-h-[44px] rounded-md border px-4 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid ${
                  selectedColour === colour
                    ? "border-deep-orchid bg-deep-orchid text-white"
                    : "border-midnight/20 text-midnight hover:border-deep-orchid hover:text-deep-orchid"
                }`}
              >
                {colour}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-midnight">Size</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Size">
          {sizesForColour.map((variant) => {
            const soldOut = variant.stockStatus === "sold_out";
            const isSelected = selectedSize === variant.size;
            return (
              <button
                key={variant.id}
                type="button"
                disabled={soldOut}
                aria-pressed={isSelected}
                onClick={() => setSelectedSize(variant.size)}
                className={`relative min-h-[44px] min-w-[44px] rounded-md border px-3 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid ${
                  soldOut
                    ? "cursor-not-allowed border-midnight/10 text-midnight/30 line-through"
                    : isSelected
                      ? "border-deep-orchid bg-deep-orchid text-white"
                      : "border-midnight/20 text-midnight hover:border-deep-orchid hover:text-deep-orchid"
                }`}
              >
                {variant.size}
                {variant.stockStatus === "unknown" ? (
                  <span className="sr-only"> (stock status unavailable)</span>
                ) : soldOut ? (
                  <span className="sr-only"> (sold out)</span>
                ) : null}
              </button>
            );
          })}
        </div>
        {sizesForColour.some((v) => v.stockStatus === "unknown") ? (
          <p className="text-xs text-midnight/40">Stock status unavailable for some sizes — message us to confirm.</p>
        ) : null}
      </div>

      <button
        type="button"
        disabled
        aria-disabled="true"
        title="Online checkout is coming soon — message us to order"
        className="mt-2 min-h-[44px] cursor-not-allowed rounded-md border border-midnight/20 bg-petal px-4 text-sm font-semibold text-midnight/50"
      >
        Add to cart — coming soon
      </button>
    </div>
  );
}
