"use client";
import { ShoppingCart } from "lucide-react";
import { cartCount, cartSubtotal, useCart } from "@/store/cart";
import { useUI } from "@/store/ui";
import { useHydrated } from "@/components/cart/use-hydrated";
import { formatBRL } from "@/lib/format";

export function CartButton() {
  const items = useCart((s) => s.items);
  const openCart = useUI((s) => s.openCart);
  const hydrated = useHydrated();
  const count = hydrated ? cartCount(items) : 0;

  return (
    <button
      onClick={openCart}
      className="group relative flex items-center gap-2 rounded-xl px-2 py-1.5 text-white transition hover:bg-white/10"
      aria-label={`Abrir carrinho com ${count} ${count === 1 ? "item" : "itens"}`}
    >
      <span className="relative">
        <ShoppingCart className="size-6 transition-transform group-hover:-rotate-6 group-active:scale-90" />
        {count > 0 && (
          <span key={count} className="absolute -right-2 -top-2 flex min-w-5 animate-pop items-center justify-center rounded-full bg-sol-500 px-1 text-[11px] font-bold text-white ring-2 ring-brand-700">
            {count}
          </span>
        )}
      </span>
      <span className="hidden text-left text-xs leading-tight lg:block">
        Carrinho
        <br />
        <strong className="text-sm">{count > 0 ? formatBRL(cartSubtotal(items)) : "Vazio"}</strong>
      </span>
    </button>
  );
}
