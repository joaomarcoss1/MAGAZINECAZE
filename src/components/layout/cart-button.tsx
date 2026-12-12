"use client";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useHydrated } from "@/components/cart/use-hydrated";
import { cartCount, useCart } from "@/store/cart";

export function CartButton() {
  const items = useCart((s) => s.items);
  const mounted = useHydrated();
  const count = mounted ? cartCount(items) : 0;

  return (
    <Link prefetch={false}
      href="/carrinho"
      className="relative flex items-center gap-2 rounded-xl px-2 py-2 text-white transition hover:bg-white/10"
    >
      <ShoppingCart className="size-6" />
      <span className="sr-only text-sm font-semibold lg:not-sr-only">Carrinho</span>
      <span className="sr-only">com {count} {count === 1 ? "item" : "itens"}</span>
      {count > 0 && (
        <span aria-hidden className="absolute -right-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-sol-700 text-[11px] font-bold text-white ring-2 ring-brand-700">
          {count}
        </span>
      )}
    </Link>
  );
}
