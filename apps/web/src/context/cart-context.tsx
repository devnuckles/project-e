"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/**
 * There is no cart API in this codebase (see AGENTS.md task scope note) —
 * the cart lives entirely in the browser until checkout, persisted to
 * localStorage so it survives a reload/tab close. One line per variant
 * (`variantId` is the merge key: adding the same size+colour again bumps
 * quantity instead of creating a duplicate row).
 */
export interface CartLineItem {
  readonly variantId: string;
  readonly productSlug: string;
  readonly productTitle: string;
  readonly colour: string;
  readonly size: string;
  readonly unitPricePoisha: number;
  readonly quantity: number;
  readonly imageUrl: string;
}

interface CartContextValue {
  readonly items: readonly CartLineItem[];
  /** False until the post-mount localStorage read completes — lets pages avoid flashing "empty cart" before hydration. */
  readonly hydrated: boolean;
  readonly itemCount: number;
  readonly subtotalPoisha: number;
  addItem: (item: Omit<CartLineItem, "quantity">, quantity?: number) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

const STORAGE_KEY = "queens-export.cart.v1";
// specs/checkout.md Security notes: "quantities (positive integers, capped per line)" —
// mirrored here as a sane client-side ceiling; the server is the real source of truth at checkout.
const MAX_LINE_QUANTITY = 10;

function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.trunc(quantity)));
}

function isCartLineItem(value: unknown): value is CartLineItem {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.variantId === "string" &&
    typeof v.productSlug === "string" &&
    typeof v.productTitle === "string" &&
    typeof v.colour === "string" &&
    typeof v.size === "string" &&
    typeof v.unitPricePoisha === "number" &&
    typeof v.quantity === "number" &&
    typeof v.imageUrl === "string"
  );
}

/**
 * Wraps the app (alongside SessionProvider) and never touches
 * window/localStorage during server render — state always starts empty and
 * is filled in from storage inside a `useEffect`, same SSR-safety shape as
 * SessionProvider's silent-refresh effect in session-context.tsx.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<readonly CartLineItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.every(isCartLineItem)) {
          setItems(parsed);
        }
      }
    } catch {
      // Corrupt or unavailable storage (private browsing, quota) — start with an empty cart.
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return; // don't overwrite stored cart with the initial empty state before the read above runs
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage full/unavailable — cart still works for the current tab, just won't persist.
    }
  }, [items, hydrated]);

  const addItem = useCallback((item: Omit<CartLineItem, "quantity">, quantity = 1) => {
    setItems((current) => {
      const existing = current.find((line) => line.variantId === item.variantId);
      if (existing) {
        return current.map((line) =>
          line.variantId === item.variantId
            ? { ...line, quantity: clampQuantity(line.quantity + quantity) }
            : line
        );
      }
      return [...current, { ...item, quantity: clampQuantity(quantity) }];
    });
  }, []);

  const removeItem = useCallback((variantId: string) => {
    setItems((current) => current.filter((line) => line.variantId !== variantId));
  }, []);

  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    setItems((current) =>
      current.map((line) => (line.variantId === variantId ? { ...line, quantity: clampQuantity(quantity) } : line))
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const itemCount = useMemo(() => items.reduce((sum, line) => sum + line.quantity, 0), [items]);
  const subtotalPoisha = useMemo(
    () => items.reduce((sum, line) => sum + line.unitPricePoisha * line.quantity, 0),
    [items]
  );

  const value = useMemo(
    () => ({ items, hydrated, itemCount, subtotalPoisha, addItem, removeItem, updateQuantity, clear }),
    [items, hydrated, itemCount, subtotalPoisha, addItem, removeItem, updateQuantity, clear]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
