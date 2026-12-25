"use client";
import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { Product } from "@/lib/catalog/types";
import type { CartProduct } from "@/lib/catalog/product-display";
import { AddToCartButton } from "./add-to-cart-button";
import { PriceTag } from "@/components/ui/price";
import { cn } from "@/lib/format";

/** Quantidade + botões de compra, com barra fixa no celular quando a caixa sai da tela. */
export function BuyBox({ product, paymentsPaused = false }: { product: CartProduct & Partial<Pick<Product, "stock">>; paymentsPaused?: boolean }) {
  const [qty, setQty] = useState(1);
  const [showBar, setShowBar] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const max = product.stock ?? (product.type === "fisico" ? 99 : 10);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div ref={ref}>
        <div className="mt-5 flex items-center gap-3">
          <span className="text-sm font-semibold text-ink-700">Quantidade:</span>
          <div className="flex items-center rounded-xl bg-areia-100 p-1 ring-1 ring-areia-200">
            <button aria-label="Diminuir" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)} className="flex size-9 items-center justify-center rounded-lg transition hover:bg-white active:scale-90 disabled:opacity-40">
              <Minus className="size-4" />
            </button>
            <span key={qty} className="w-10 animate-pop text-center font-bold tabular-nums" aria-live="polite">{qty}</span>
            <button aria-label="Aumentar" disabled={qty >= max} onClick={() => setQty((q) => q + 1)} className="flex size-9 items-center justify-center rounded-lg transition hover:bg-white active:scale-90 disabled:opacity-40">
              <Plus className="size-4" />
            </button>
          </div>
          {product.stock !== null && <span className="text-xs text-ink-400">({product.stock} disponíveis)</span>}
        </div>
        <div className="mt-5 grid gap-3">
          {!paymentsPaused && <AddToCartButton product={product} buyNow quantity={qty} size="lg" className="w-full" />}
          <AddToCartButton product={product} quantity={qty} size="lg" className="w-full" />
        </div>
      </div>

      <div
        className={cn(
          "fixed inset-x-0 bottom-16 z-30 border-t border-areia-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_-12px_rgb(10_44_71/0.25)] backdrop-blur transition-transform duration-300 lg:hidden",
          showBar ? "translate-y-0" : "pointer-events-none translate-y-[200%]",
        )}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-ink-500">{product.title}</p>
            <PriceTag cents={product.priceCents} className="text-xl" />
          </div>
          <AddToCartButton product={product} quantity={qty} compact className="size-12" />
          {!paymentsPaused && <AddToCartButton product={product} buyNow quantity={qty} size="md" />}
        </div>
      </div>
    </>
  );
}
