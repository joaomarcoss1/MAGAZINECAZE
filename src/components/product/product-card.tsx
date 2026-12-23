import Link from "next/link";
import { Download, ExternalLink, Star, Truck } from "lucide-react";
import { cartProduct, type ProductCardData } from "@/lib/catalog/product-display";
import { externalStoreLabel, isDigital } from "@/lib/catalog/types";
import { store } from "@/lib/config";
import { isCatalogOnly } from "@/lib/env";
import { cn, compactNumber, discountPercent } from "@/lib/format";
import { Price, PriceTag } from "@/components/ui/price";
import { ProductCover } from "./product-cover";
import { AddToCartButton } from "./add-to-cart-button";
import { FavoriteButton } from "./favorite-button";

function badgeStyle(label: string) {
  const l = label.toLowerCase();
  if (l.includes("vendido")) return "bg-sol-700 text-white";
  if (l.includes("oferta")) return "bg-coral-600 text-white";
  if (l.includes("frete")) return "bg-mandacaru-700 text-white";
  if (l.includes("novo")) return "bg-caja-400 text-ink-900";
  return "bg-brand-700 text-white";
}

export function ProductCard({ product, priority = false }: { product: ProductCardData; priority?: boolean }) {
  // Vitrine sem compras (checkout pausado): mostra preço e detalhes, sem carrinho nem Pix.
  const catalogOnly = isCatalogOnly(process.env);
  const off = discountPercent(product.priceCents, product.compareAtCents);
  const external = Boolean(product.externalUrl);
  const href = `/produto/${product.slug}`;
  // Físicos podem ter variações (tamanho, cor...): a escolha acontece na página do produto.
  const physical = !external && product.type === "fisico";
  const canBuy = !external && !physical && !catalogOnly;
  const cart = cartProduct(product);
  const freeShipping = !external && !isDigital(product) && product.priceCents >= store.freeShippingFromCents;

  return (
    <article className="group/card relative flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-card)] ring-1 ring-areia-200 transition-all duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)] hover:ring-brand-200">
      {/* Imagem */}
      <div className="relative overflow-hidden">
        <Link prefetch={false} href={href} aria-label={product.title} tabIndex={-1}>
          <ProductCover
            product={product}
            className="aspect-square transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover/card:scale-[1.06]"
            hideLabel
            priority={priority}
          />
        </Link>

        {off && !external && (
          <span className="absolute left-0 top-3 rounded-r-full bg-coral-600 py-1 pl-2.5 pr-3 text-xs font-extrabold text-white shadow-md">
            -{off}%
          </span>
        )}
        {external && product.externalStore && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-ink-900 shadow-sm ring-1 ring-black/5">
            Parceiro · {externalStoreLabel[product.externalStore]}
          </span>
        )}
        <FavoriteButton id={product.id} title={product.title} className="absolute right-3 top-3 z-10" />

        {/* Ação rápida no hover (desktop) */}
        {!external && !catalogOnly && (
          <div className="absolute inset-x-3 bottom-3 z-10 hidden translate-y-3 opacity-0 transition-all duration-300 ease-[var(--ease-out-expo)] group-hover/card:translate-y-0 group-hover/card:opacity-100 lg:block">
            {physical ? (
              <Link prefetch={false} href={href} className="flex h-9 w-full items-center justify-center rounded-xl bg-brand-600 text-sm font-semibold text-white shadow-md transition hover:bg-brand-700">
                Ver opções
              </Link>
            ) : (
              <AddToCartButton product={cart} size="sm" className="w-full" />
            )}
          </div>
        )}
      </div>

      {/* Conteúdo */}
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        {product.badge && !external && (
          <span className={cn("mb-2 w-fit rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide", badgeStyle(product.badge))}>
            {product.badge}
          </span>
        )}
        <Link prefetch={false} href={href} className="after:absolute after:inset-0 after:content-['']">
          <h3 title={product.title} className="line-clamp-3 min-h-[2.5em] text-[13.5px] font-medium leading-snug text-ink-900 transition-colors group-hover/card:text-brand-700 sm:text-sm">
            {product.title}
          </h3>
        </Link>

        {product.reviewsCount > 0 && (
          <div className="mt-1.5 flex items-center gap-1 text-[11px] text-ink-500">
            <Star className="size-3.5 fill-caja-400 text-caja-400" />
            <span className="font-semibold text-ink-700">{product.rating.toFixed(1)}</span>
            <span className="text-ink-200">|</span>
            <span>
              {external
                ? `${compactNumber(product.reviewsCount)} ${product.reviewsCount === 1 ? "avaliação" : "avaliações"}`
                : product.soldCount > 0
                  ? `${compactNumber(product.soldCount)} vendidos`
                  : `${compactNumber(product.reviewsCount)} ${product.reviewsCount === 1 ? "avaliação" : "avaliações"}`}
            </span>
          </div>
        )}

        <div className="mt-auto pt-2.5">
          {external ? (
            <div>
              {product.priceCents > 0 ? (
                <>
                  <PriceTag cents={product.priceCents} className="text-[1.35rem]" />
                  <p className="mt-0.5 text-[11px] text-ink-500">
                    na {product.externalStore ? externalStoreLabel[product.externalStore] : "loja parceira"} · preço de referência
                  </p>
                </>
              ) : (
                <p className="text-xs text-ink-500">
                  Preço e entrega na {product.externalStore ? externalStoreLabel[product.externalStore] : "loja parceira"}
                </p>
              )}
              <p className="mt-1 flex items-center gap-1 text-sm font-bold text-brand-700">
                Ver oferta <ExternalLink className="size-3.5" />
              </p>
            </div>
          ) : (
            <Price priceCents={product.priceCents} compareAtCents={product.compareAtCents} catalogOnly={catalogOnly} />
          )}
        </div>

        <div className="mt-2 flex items-end justify-between gap-2">
          {!external && !catalogOnly ? (
            <span className="flex items-center gap-1 text-[11px] font-bold text-mandacaru-700">
              {isDigital(product) ? (
                <><Download className="size-3.5" /> Acesso imediato</>
              ) : freeShipping ? (
                <><Truck className="size-3.5" /> Frete grátis</>
              ) : (
                <><Truck className="size-3.5" /> Envio rastreado</>
              )}
            </span>
          ) : (
            <span />
          )}
          {canBuy && <AddToCartButton product={cart} compact className="relative z-10 lg:hidden" />}
          {(physical || (catalogOnly && !external)) && (
            <Link prefetch={false} href={href} className="relative z-10 rounded-lg px-2.5 py-1.5 text-xs font-bold text-brand-700 ring-1 ring-brand-200 transition hover:bg-brand-50 lg:hidden">
              {catalogOnly ? "Ver detalhes" : "Ver opções"}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: ProductCardData[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
      {products.map((p, i) => (
        <div key={p.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
          <ProductCard product={p} />
        </div>
      ))}
    </div>
  );
}

export function ProductRail({ products }: { products: ProductCardData[] }) {
  return (
    <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 pt-1 sm:gap-4 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
      {products.map((p) => (
        <div key={p.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-auto">
          <ProductCard product={p} />
        </div>
      ))}
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-areia-200">
      <div className="skeleton aspect-square" />
      <div className="space-y-2 p-4">
        <div className="skeleton h-3.5 w-full rounded" />
        <div className="skeleton h-3.5 w-2/3 rounded" />
        <div className="skeleton mt-4 h-6 w-1/2 rounded" />
        <div className="skeleton h-3 w-3/4 rounded" />
      </div>
    </div>
  );
}
