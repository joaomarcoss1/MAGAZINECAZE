import Link from "next/link";
import { ChevronRight, Zap } from "lucide-react";
import type { Product } from "@/lib/catalog/types";
import { discountPercent, formatBRL } from "@/lib/format";
import { ProductCover } from "@/components/product/product-cover";
import { PriceTag } from "@/components/ui/price";
import { Countdown } from "./countdown";

/** Ofertas relâmpago (estilo Shopee): faixa com contagem regressiva e maiores descontos. */
export function FlashDeals({ products }: { products: Product[] }) {
  return (
    <section className="overflow-hidden rounded-3xl bg-white shadow-[var(--shadow-card)] ring-1 ring-areia-200">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-caja-300 via-caja-400 to-sol-400 px-5 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex items-center gap-1.5 text-xl font-extrabold italic tracking-tight text-ink-900 sm:text-2xl">
            <Zap className="size-6 animate-pulse fill-sol-600 text-sol-600" /> OFERTAS RELÂMPAGO
          </h2>
          <span className="hidden text-sm font-semibold text-ink-700 sm:inline">Terminam em</span>
          <Countdown />
        </div>
        <Link href="/produtos?ordem=menor-preco" className="flex items-center gap-0.5 text-sm font-bold text-ink-900 hover:underline">
          Ver todas <ChevronRight className="size-4" />
        </Link>
      </div>
      <div className="scrollbar-none flex snap-x gap-3 overflow-x-auto p-4 sm:gap-4 sm:p-5">
        {products.map((p) => {
          const off = discountPercent(p.priceCents, p.compareAtCents) ?? 0;
          const save = (p.compareAtCents ?? p.priceCents) - p.priceCents;
          return (
            <Link
              key={p.id}
              href={`/produto/${p.slug}`}
              className="group w-40 shrink-0 snap-start sm:w-44"
            >
              <div className="relative overflow-hidden rounded-2xl">
                <ProductCover product={p} size="thumb" className="aspect-square transition duration-500 group-hover:scale-105" />
                <span className="absolute right-0 top-0 rounded-bl-2xl bg-coral-500 px-2.5 py-1.5 text-center text-xs font-extrabold leading-none text-white">
                  {off}%<br />
                  <span className="text-[9px] font-bold">OFF</span>
                </span>
              </div>
              <p className="mt-2 line-clamp-1 text-sm font-medium text-ink-700 group-hover:text-brand-700">{p.title}</p>
              <PriceTag cents={p.priceCents} className="mt-1 text-xl text-sol-600" />
              <div className="mt-1.5 overflow-hidden rounded-full bg-sol-100">
                <div className="flex h-4 items-center justify-center rounded-full bg-gradient-to-r from-sol-400 to-coral-500 text-[10px] font-bold uppercase text-white" style={{ width: `${Math.max(35, off)}%` }}>
                  Economize {formatBRL(save)}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
