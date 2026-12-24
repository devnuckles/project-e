"use client";

import { useEffect, useMemo, useState } from "react";
import { formatTaka } from "@queens-export/shared";
import type { ProductVariant } from "@/lib/catalog-api";
import { useCart } from "@/context/cart-context";
import { saleDiscountPercent } from "@/lib/product-helpers";
import { buildMessengerOrderLink, buildWhatsappOrderLink } from "@/lib/social-order-links";

const MAX_QUANTITY = 10;
const ADDED_FEEDBACK_MS = 2000;

interface VariantSelectorProps {
  variants: readonly ProductVariant[];
  /** Identity fields for the cart line item — this component builds `CartLineItem`s, it doesn't own cart state. */
  productSlug: string;
  productTitle: string;
  imageUrl: string;
  /** specs/social-order-buttons.md — absolute URL for the WhatsApp message; both ids may be null (button hidden). */
  productUrl: string;
  whatsappNumber: string | null;
  facebookPageUsername: string | null;
}

/**
 * The one genuinely interactive piece of the product page (colour/size
 * selection, quantity and add-to-cart) — everything else on the page is a
 * Server Component.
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
 */
export function VariantSelector({
  variants,
  productSlug,
  productTitle,
  imageUrl,
  productUrl,
  whatsappNumber,
  facebookPageUsername,
}: VariantSelectorProps) {
  const { addItem } = useCart();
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

  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  // A fresh size/colour pick means a fresh "add to cart" decision — drop any
  // stale success state and reset quantity back to the default.
  useEffect(() => {
    setAdded(false);
    setQuantity(1);
  }, [selectedVariant?.id]);

  useEffect(() => {
    if (!added) return;
    const timeout = setTimeout(() => setAdded(false), ADDED_FEEDBACK_MS);
    return () => clearTimeout(timeout);
  }, [added]);

  const canAdd = selectedVariant !== undefined && selectedVariant.stockStatus !== "sold_out";

  const handleAddToCart = () => {
    if (!selectedVariant || !canAdd) return;
    addItem(
      {
        variantId: selectedVariant.id,
        productSlug,
        productTitle,
        colour: selectedVariant.colour,
        size: selectedVariant.size,
        unitPricePoisha: selectedVariant.pricePoisha,
        imageUrl,
      },
      quantity
    );
    setAdded(true);
  };

  const addToCartLabel = !selectedVariant
    ? "Select a size"
    : selectedVariant.stockStatus === "sold_out"
      ? "Sold out"
      : added
        ? "Added ✓"
        : "Add to cart";

  const prices = variants.map((v) => v.pricePoisha);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const priceLabel = selectedVariant
    ? formatTaka(selectedVariant.pricePoisha)
    : min === max
      ? formatTaka(min)
      : `${formatTaka(min)}–${formatTaka(max)}`;

  // specs/merchandising.md #2: only once a specific variant is selected —
  // a price range can't honestly carry a single discount percentage.
  const selectedDiscountPercent = selectedVariant ? saleDiscountPercent(selectedVariant) : null;

  // specs/social-order-buttons.md #2-#3: same "needs a size" gating as the
  // cart — a product/size pair is what both links promise to pre-fill.
  const whatsappLink = selectedVariant
    ? buildWhatsappOrderLink(whatsappNumber, {
        productSlug,
        productTitle,
        colour: selectedVariant.colour,
        size: selectedVariant.size,
        productUrl,
      })
    : null;
  const messengerLink = selectedVariant
    ? buildMessengerOrderLink(facebookPageUsername, {
        productSlug,
        productTitle,
        colour: selectedVariant.colour,
        size: selectedVariant.size,
        productUrl,
      })
    : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <p className="font-heading text-xl text-midnight">{priceLabel}</p>
        {selectedVariant?.compareAtPricePoisha && selectedDiscountPercent !== null ? (
          <>
            <span className="text-sm text-midnight/40 line-through">
              {formatTaka(selectedVariant.compareAtPricePoisha)}
            </span>
            <span className="rounded bg-midnight px-2 py-0.5 text-xs font-medium text-white">
              -{selectedDiscountPercent}%
            </span>
          </>
        ) : null}
      </div>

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

      <div className="mt-2 flex items-center gap-3">
        <div className="flex items-center rounded-md border border-midnight/20">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={!canAdd || quantity <= 1}
            aria-label="Decrease quantity"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-base font-medium text-midnight transition hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:text-midnight/30"
          >
            &minus;
          </button>
          <span className="w-8 text-center text-sm font-medium text-midnight" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(MAX_QUANTITY, q + 1))}
            disabled={!canAdd || quantity >= MAX_QUANTITY}
            aria-label="Increase quantity"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-base font-medium text-midnight transition hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:text-midnight/30"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={!canAdd}
          aria-disabled={!canAdd}
          title={canAdd ? undefined : "Select an in-stock size to continue"}
          className={`min-h-[44px] flex-1 rounded-md px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid ${
            !canAdd
              ? "cursor-not-allowed border border-midnight/20 bg-petal text-midnight/50"
              : added
                ? "bg-midnight text-white"
                : "bg-deep-orchid text-white hover:bg-deep-orchid/90"
          }`}
        >
          {addToCartLabel}
        </button>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {added ? "Added to cart." : ""}
      </p>

      {whatsappLink || messengerLink ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          {whatsappLink ? (
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-md border border-midnight/20 px-4 text-sm font-medium text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
            >
              Order on WhatsApp
            </a>
          ) : null}
          {messengerLink ? (
            <a
              href={messengerLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-md border border-midnight/20 px-4 text-sm font-medium text-midnight transition hover:border-deep-orchid hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
            >
              Order on Messenger
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
