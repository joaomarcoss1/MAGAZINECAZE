"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Minus, Plus, ShoppingBag, Trash2, Truck, X } from "lucide-react";
import { cartHasPhysical, cartSubtotal, useCart } from "@/store/cart";
import { useUI } from "@/store/ui";
import { store } from "@/lib/config";
import { formatBRL, pixPrice } from "@/lib/format";
import { ProductCover } from "@/components/product/product-cover";
import { ButtonLink } from "@/components/ui/button";
import { useHydrated } from "./use-hydrated";

export function CartDrawer({ paymentsPaused = false }: { paymentsPaused?: boolean }) {
  const { cartOpen, closeCart } = useUI();
  const { items, setQuantity, remove } = useCart();
  const hydrated = useHydrated();

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeCart();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [cartOpen, closeCart]);

  if (!hydrated || !cartOpen) return null;

  const subtotal = cartSubtotal(items);
  const physical = cartHasPhysical(items);
  const missing = Math.max(0, store.freeShippingFromCents - subtotal);
  const progress = Math.min(100, (subtotal / store.freeShippingFromCents) * 100);

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Carrinho">
      <button aria-label="Fechar carrinho" onClick={closeCart} className="absolute inset-0 animate-fade-in bg-ink-900/50 backdrop-blur-[2px]" />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md animate-slide-in-right flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-areia-200 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <ShoppingBag className="size-5 text-sol-500" /> Seu carrinho
            <span className="rounded-full bg-areia-100 px-2 py-0.5 text-xs font-bold text-ink-500">{items.length}</span>
          </h2>
          <button onClick={closeCart} aria-label="Fechar" className="rounded-full p-2 text-ink-500 transition hover:rotate-90 hover:bg-areia-100">
            <X className="size-5" />
          </button>
        </header>

        {physical && (
          <div className="border-b border-areia-200 bg-mandacaru-50/60 px-5 py-3">
            <p className="flex items-center gap-2 text-xs font-semibold text-mandacaru-700">
              <Truck className="size-4" />
              {missing > 0 ? <>Faltam <strong>{formatBRL(missing)}</strong> para o frete grátis</> : "Você ganhou frete grátis! 🎉"}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mandacaru-100">
              <div className="h-full rounded-full bg-gradient-to-r from-mandacaru-500 to-mandacaru-600 transition-all duration-700" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <span className="flex size-20 items-center justify-center rounded-full bg-areia-100"><ShoppingBag className="size-9 text-ink-400" /></span>
            <p className="mt-4 font-bold">Seu carrinho está vazio</p>
            <ButtonLink href="/produtos?ordem=mais-vendidos" onClick={closeCart} variant="buy" className="mt-5">Ver mais vendidos</ButtonLink>
          </div>
        ) : (
          <ul className="flex-1 divide-y divide-areia-200 overflow-y-auto px-5">
            {items.map((i) => (
              <li key={i.id} className="flex animate-fade-up gap-3 py-4">
                <Link href={`/produto/${i.slug}`} onClick={closeCart}>
                  <ProductCover product={i} size="thumb" className="size-18 rounded-xl" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link href={`/produto/${i.slug}`} onClick={closeCart} className="line-clamp-2 text-sm font-semibold leading-snug hover:text-brand-700">
                    {i.title}
                  </Link>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    {i.type === "fisico" ? (
                      <div className="flex items-center rounded-full ring-1 ring-ink-200">
                        <button aria-label="Diminuir" className="p-1.5 hover:text-sol-700" onClick={() => setQuantity(i.id, i.quantity - 1)}><Minus className="size-3.5" /></button>
                        <span className="w-6 text-center text-sm font-semibold tabular-nums">{i.quantity}</span>
                        <button aria-label="Aumentar" className="p-1.5 hover:text-sol-700" onClick={() => setQuantity(i.id, i.quantity + 1)}><Plus className="size-3.5" /></button>
                      </div>
                    ) : (
                      <span className="text-[11px] font-semibold text-mandacaru-600">Acesso imediato</span>
                    )}
                    <div className="flex items-center gap-1">
                      <span className="font-display font-extrabold">{formatBRL(i.priceCents * i.quantity)}</span>
                      <button aria-label="Remover" onClick={() => remove(i.id)} className="rounded-full p-1.5 text-ink-400 transition hover:bg-coral-50 hover:text-coral-600">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {items.length > 0 && (
          <footer className="space-y-3 border-t border-areia-200 bg-areia-50 p-5">
            <div className="flex items-end justify-between">
              <span className="text-sm text-ink-500">Subtotal</span>
              <span className="font-display text-2xl font-extrabold">{formatBRL(subtotal)}</span>
            </div>
            {paymentsPaused ? (
              <p className="text-sm text-ink-700">Pagamentos em ativação. Seu carrinho fica salvo; no carrinho você pode pedir um aviso por e-mail.</p>
            ) : <>
              <p className="text-right text-xs font-semibold text-mandacaru-700">ou {formatBRL(pixPrice(subtotal))} no Pix</p>
              <ButtonLink href="/checkout" onClick={closeCart} variant="buy" size="lg" className="w-full">Finalizar compra</ButtonLink>
            </>}
            <ButtonLink href="/carrinho" onClick={closeCart} variant="outline" className="w-full">Ver carrinho completo</ButtonLink>
          </footer>
        )}
      </aside>
    </div>
  );
}
