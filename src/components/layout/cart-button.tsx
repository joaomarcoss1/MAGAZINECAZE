"use client";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { cartCount, useCart } from "@/store/cart";
import { useUI } from "@/store/ui";
import { useHydrated } from "@/components/cart/use-hydrated";

export function CartButton({ paused = false }: { paused?: boolean }) {
  const items = useCart((s) => s.items);
  const openCart = useUI((s) => s.openCart);
  const mounted = useHydrated();
  const count = mounted && !paused ? cartCount(items) : 0;

  return (
    <Link prefetch={false}
      href={paused ? "/checkout" : "/carrinho"}
      onClick={(event) => {
        if (paused || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        openCart();
      }}
      className="storefront-action relative flex min-h-11 items-center gap-1.5 rounded-xl bg-caja-200 px-2.5 text-brand-950 hover:bg-caja-300 sm:px-3"
    >
      <ShoppingCart className="size-5" aria-hidden />
      <span className="sr-only text-sm font-semibold min-[380px]:not-sr-only">Carrinho</span>
      <span className="sr-only">{paused ? "Compras pausadas" : `com ${count} ${count === 1 ? "item" : "itens"}`}</span>
      {count > 0 && (
        <span aria-hidden className="absolute -right-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-sol-700 text-[11px] font-bold text-white ring-2 ring-brand-700">
          {count}
        </span>
      )}
    </Link>
  );
}
