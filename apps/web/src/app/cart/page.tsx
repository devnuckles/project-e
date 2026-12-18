"use client";

import Link from "next/link";
import { formatTaka } from "@queens-export/shared";
import { useCart, type CartLineItem } from "@/context/cart-context";
import { ProductImage } from "@/components/product-image";

/**
 * Client-rendered: the cart lives in localStorage (see cart-context.tsx), so
 * there's nothing for the server to render on first paint — same tradeoff
 * account/page.tsx makes for session state. `hydrated` gates a loading state
 * so this never flashes "Your cart is empty" before the real cart has had a
 * chance to load from storage.
 */
export default function CartPage() {
  const { items, hydrated, subtotalPoisha, removeItem, updateQuantity, clear } = useCart();

  if (!hydrated) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-sm text-midnight/60" aria-live="polite">
          Loading your cart…
        </p>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto flex max-w-sm flex-col items-center gap-4 px-4 py-24 text-center">
        <h1 className="font-heading text-2xl text-midnight">Your cart is empty</h1>
        <p className="text-sm text-midnight/70">Browse the shop to find your next favourite piece.</p>
        <Link
          href="/products"
          className="mt-2 inline-flex min-h-[44px] items-center rounded-md bg-deep-orchid px-6 text-sm font-semibold text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
        >
          Continue shopping
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-heading text-2xl text-midnight">Your cart</h1>

      <ul className="mt-6 flex flex-col divide-y divide-midnight/10">
        {items.map((item) => (
          <CartLine
            key={item.variantId}
            item={item}
            onRemove={() => removeItem(item.variantId)}
            onQuantityChange={(quantity) => updateQuantity(item.variantId, quantity)}
          />
        ))}
      </ul>

      <div className="mt-8 flex flex-col gap-4 border-t border-midnight/10 pt-6">
        <div className="flex items-center justify-between">
          <span className="text-base font-semibold text-midnight">Subtotal</span>
          <span className="font-heading text-xl text-midnight">{formatTaka(subtotalPoisha)}</span>
        </div>
        <p className="text-xs text-midnight/50">
          Delivery charge is calculated at checkout based on your district. Review our{" "}
          <Link href="/returns" className="font-medium text-deep-orchid underline-offset-2 hover:underline">
            returns &amp; exchange policy
          </Link>{" "}
          before you order.
        </p>

        <Link
          href="/checkout"
          className="flex min-h-[44px] items-center justify-center rounded-md bg-deep-orchid px-4 text-sm font-semibold text-white transition hover:bg-deep-orchid/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
        >
          Proceed to checkout
        </Link>
        <button
          type="button"
          onClick={clear}
          className="min-h-[44px] self-start text-sm text-midnight/50 underline-offset-2 transition hover:text-deep-orchid hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
        >
          Clear cart
        </button>
      </div>
    </main>
  );
}

function CartLine({
  item,
  onRemove,
  onQuantityChange,
}: {
  item: CartLineItem;
  onRemove: () => void;
  onQuantityChange: (quantity: number) => void;
}) {
  const lineTotalPoisha = item.unitPricePoisha * item.quantity;

  return (
    <li className="flex gap-4 py-4">
      <Link href={`/products/${item.productSlug}`} className="relative h-24 w-20 shrink-0 overflow-hidden rounded-md bg-petal">
        <ProductImage url={item.imageUrl} alt={item.productTitle} sizes="80px" />
      </Link>

      <div className="flex flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/products/${item.productSlug}`}
            className="font-heading text-sm text-midnight hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
          >
            {item.productTitle}
          </Link>
          <span className="whitespace-nowrap text-sm font-semibold text-midnight">{formatTaka(lineTotalPoisha)}</span>
        </div>
        <p className="text-xs text-midnight/60">
          {item.colour} &middot; Size {item.size}
        </p>
        <p className="text-xs text-midnight/50">{formatTaka(item.unitPricePoisha)} each</p>

        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center rounded-md border border-midnight/20">
            <button
              type="button"
              onClick={() => onQuantityChange(item.quantity - 1)}
              disabled={item.quantity <= 1}
              aria-label={`Decrease quantity of ${item.productTitle}, ${item.colour}, size ${item.size}`}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center text-base font-medium text-midnight transition hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:text-midnight/30"
            >
              &minus;
            </button>
            <span className="w-8 text-center text-sm font-medium text-midnight" aria-live="polite">
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={() => onQuantityChange(item.quantity + 1)}
              disabled={item.quantity >= 10}
              aria-label={`Increase quantity of ${item.productTitle}, ${item.colour}, size ${item.size}`}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center text-base font-medium text-midnight transition hover:text-deep-orchid focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid disabled:cursor-not-allowed disabled:text-midnight/30"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${item.productTitle}, ${item.colour}, size ${item.size} from cart`}
            className="min-h-[44px] text-sm text-midnight/50 underline-offset-2 transition hover:text-deep-orchid hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid"
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}
