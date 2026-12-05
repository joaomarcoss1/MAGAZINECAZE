"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { trackStorefrontEvent } from "@/lib/operations/storefront-events-client";
import type { StorefrontItem } from "@/lib/operations/storefront-events";
import type { Product } from "@/lib/catalog/types";

export type CartItem = Pick<
  Product,
  "id" | "slug" | "title" | "type" | "priceCents" | "compareAtCents" | "coverTheme" | "coverIcon" | "imageUrl"
> & { quantity: number; variantId?: string };
type CartProduct = Product & { variantId?: string } | CartItem;

export const cartLineKey = ({ id, variantId }: { id: string; variantId?: string }) => variantId ? id + ":" + variantId : id;

type CartState = {
  items: CartItem[];
  add: (p: CartProduct, qty?: number) => void;
  addTogether: (first: CartProduct, second: CartProduct) => boolean;
  setQuantity: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
};

/** Itens digitais só fazem sentido com quantidade 1. */
const maxQty = (type: Product["type"]) => (type === "fisico" ? 10 : 1);

function addItem(items: CartItem[], p: CartProduct, qty: number): CartItem[] {
  const key = cartLineKey(p);
  if (items.some((item) => cartLineKey(item) === key)) {
    return items.map((item) => cartLineKey(item) === key
      ? { ...item, quantity: Math.min(maxQty(item.type), item.quantity + qty) } : item);
  }
  const { id, slug, variantId, title, type, priceCents, compareAtCents, coverTheme, coverIcon, imageUrl } = p;
  return [...items, { id, slug, variantId, title, type, priceCents, compareAtCents, coverTheme, coverIcon, imageUrl,
    quantity: Math.min(maxQty(type), qty) }];
}

function addedLines(previous: CartItem[], next: CartItem[]): StorefrontItem[] {
  const quantities = new Map(previous.map((item) => [cartLineKey(item), item.quantity]));
  return next.flatMap((item) => {
    const quantity = item.quantity - (quantities.get(cartLineKey(item)) ?? 0);
    return quantity > 0 ? [{ id: item.id, variantId: item.variantId, quantity }] : [];
  });
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (p, qty = 1) => {
        let added: StorefrontItem[] = [];
        set((s) => {
          const items = addItem(s.items, p, qty);
          added = addedLines(s.items, items);
          return { items };
        });
        if (added.length) trackStorefrontEvent("add_to_cart", added);
      },
      addTogether: (first, second) => {
        let accepted = false;
        let added: StorefrontItem[] = [];
        set((s) => {
          const items = addItem(addItem(s.items, first, 1), second, 1);
          if (items.length > 30) return s;
          accepted = true;
          added = addedLines(s.items, items);
          return { items };
        });
        if (added.length) trackStorefrontEvent("add_to_cart", added);
        return accepted;
      },
      setQuantity: (id, qty) =>
        set((s) => ({ items: s.items.map((i) => (cartLineKey(i) === id ? { ...i, quantity: Math.max(1, Math.min(maxQty(i.type), qty)) } : i)) })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => cartLineKey(i) !== id) })),
      clear: () => set({ items: [] }),
    }),
    { name: "caze-cart", version: 1 },
  ),
);

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);
export const cartSubtotal = (items: CartItem[]) => items.reduce((n, i) => n + i.priceCents * i.quantity, 0);
export const cartSavings = (items: CartItem[]) =>
  items.reduce((n, i) => n + Math.max(0, (i.compareAtCents ?? i.priceCents) - i.priceCents) * i.quantity, 0);
export const cartHasPhysical = (items: CartItem[]) => items.some((i) => i.type === "fisico");
