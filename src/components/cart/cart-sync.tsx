"use client";

import { useEffect } from "react";
import { cartLineKey, useCart, type CartItem } from "@/store/cart";

export function CartSync() {
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe: (() => void) | undefined;
    let chain = Promise.resolve();
    const push = (items: CartItem[]) => {
      const lines = items.slice(0, 30).map(({ id, quantity, variantId }) => ({ id, quantity, variantId }));
      chain = chain.then(async () => {
        if (controller.signal.aborted) return;
        await fetch("/api/carrinho", {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lines),
          signal: controller.signal, keepalive: true,
        });
      }).catch(() => {});
    };
    async function restore() {
      const response = await fetch("/api/carrinho", { signal: controller.signal });
      if (!response.ok) return;
      const data = await response.json() as { userId: string; items: CartItem[] };
      if (controller.signal.aborted) return;
      const owner = localStorage.getItem("caze-cart-owner");
      const local = owner && owner !== data.userId ? [] : useCart.getState().items;
      const merged = new Map(data.items.map((item) => [cartLineKey(item), item]));
      for (const item of local) {
        const server = merged.get(cartLineKey(item));
        if (!server) merged.set(cartLineKey(item), item);
        else merged.set(cartLineKey(item), { ...server, quantity: Math.max(server.quantity, item.quantity) });
      }
      localStorage.setItem("caze-cart-owner", data.userId);
      const items = [...merged.values()].slice(0, 30);
      useCart.setState({ items });
      if (items.length !== data.items.length || items.some((item, i) => !data.items[i] || cartLineKey(item) !== cartLineKey(data.items[i]) || item.quantity !== data.items[i]?.quantity)) push(items);
      unsubscribe = useCart.subscribe((state, previous) => {
        if (state.items === previous.items) return;
        clearTimeout(timer);
        timer = setTimeout(() => push(state.items), 250);
      });
    }
    void restore().catch(() => {});
    return () => { controller.abort(); clearTimeout(timer); unsubscribe?.(); };
  }, []);
  return null;
}
