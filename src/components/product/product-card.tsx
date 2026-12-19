import Link from "next/link";
import { cartProduct, type ProductCardData } from "@/lib/catalog/product-display";
import { isDigital } from "@/lib/catalog/types";
import { isCatalogOnly } from "@/lib/env";
import { Badge, badgeTone } from "@/components/ui/badge";
import { Price } from "@/components/ui/price";
import { Rating } from "@/components/ui/rating";
import { ProductCover } from "./product-cover";
import { AddToCartButton } from "./add-to-cart-button";
import { Download, Truck } from "lucide-react";

export function ProductCard({ product }: { product: ProductCardData }) {
  const catalogOnly = isCatalogOnly(process.env);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-areia-300/65 bg-white transition duration-200 hover:border-brand-300 hover:shadow-[var(--shadow-card)]">
      <div className="relative grid aspect-[4/3] place-items-center bg-areia-50">
        <ProductCover product={product} hideLabel={Boolean(product.badge)} className="aspect-[4/3] w-full scale-70 rounded-md transition duration-300 group-hover:brightness-105" />
        {product.badge && (
          <Badge tone={badgeTone(product.badge)} className="absolute left-3 top-3 shadow-sm">
            {product.badge}
          </Badge>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Rating value={product.rating} count={product.reviewsCount} />
        <Link prefetch={false} href={`/produto/${product.slug}`} className="after:absolute after:inset-0 after:content-['']">
          <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-ink-900 group-hover:text-brand-700">
            {product.title}
          </h3>
        </Link>
        <p className="line-clamp-2 text-xs text-ink-500">{product.subtitle}</p>
        <div className="mt-auto pt-2">
          <Price priceCents={product.priceCents} compareAtCents={product.compareAtCents} catalogOnly={catalogOnly} />
        </div>
        {!catalogOnly && <div className="flex items-center gap-1.5 text-xs font-medium text-mandacaru-700">
          {isDigital(product) ? (
            <>
              <Download className="size-3.5" /> Acesso imediato
            </>
          ) : (
            <>
              <Truck className="size-3.5" /> Envio com rastreio
            </>
          )}
        </div>}
        {catalogOnly || product.type === "fisico" ? <Link prefetch={false} href={`/produto/${product.slug}`} className="relative z-10 mt-1 rounded-lg border border-areia-300 p-2 text-center text-sm font-semibold">{catalogOnly ? "Ver detalhes" : "Ver opções"}</Link> :
          <AddToCartButton product={cartProduct(product)} className="relative z-10 mt-1 w-full" size="sm" />}
      </div>
    </article>
  );
}

export function ProductRail({ products }: { products: ProductCardData[] }) {
  return (
    <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
      {products.map((p) => (
        <div key={p.id} className="w-[72%] shrink-0 snap-start sm:w-[42%] lg:w-auto">
          <ProductCard product={p} />
        </div>
      ))}
    </div>
  );
}
