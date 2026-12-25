import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Product } from "@/lib/catalog/types";
import { discountPercent, formatBRL } from "@/lib/format";
import { ProductCover } from "@/components/product/product-cover";
import { PriceTag } from "@/components/ui/price";

/** Faixa com os maiores descontos reais do catálogo (preço "de" maior que o preço atual). */
export function FlashDeals({ products }: { products: Product[] }) {
  return (
    <section>
      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 className="font-display text-2xl font-bold text-ink-900 sm:text-3xl">Maiores descontos</h2>
        <Link prefetch={false} href="/produtos?ordem=menor-preco" className="flex items-center gap-0.5 text-sm font-semibold text-brand-700 hover:underline">
          Ver todos <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:gap-4 lg:mx-0 lg:px-0">
        {products.map((p) => {
          const off = discountPercent(p.priceCents, p.compareAtCents) ?? 0;
          const save = (p.compareAtCents ?? p.priceCents) - p.priceCents;
          return (
            <Link prefetch={false} key={p.id} href={`/produto/${p.slug}`} className="group flex w-40 shrink-0 snap-start flex-col rounded-xl bg-white p-2.5 ring-1 ring-areia-200 transition-shadow hover:shadow-[var(--shadow-card)] sm:w-44">
              <ProductCover product={p} size="thumb" className="aspect-square rounded-lg" />
              <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm leading-5 text-ink-900 group-hover:text-brand-700" title={p.title}>
                {p.title}
              </p>
              {p.compareAtCents && <p className="mt-1 text-xs text-ink-500"><span className="line-through">{formatBRL(p.compareAtCents)}</span> <span className="font-bold text-mandacaru-700">{off}% OFF</span></p>}
              <PriceTag cents={p.priceCents} className="mt-0.5 text-xl" />
              <p className="mt-1 text-xs text-ink-700">Economize {formatBRL(save)}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
