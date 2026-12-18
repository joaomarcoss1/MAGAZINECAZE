"use client";
import Link from "next/link";
import { Heart, Trash2 } from "lucide-react";
import { useWishlist } from "@/store/wishlist";
import { useHydrated } from "@/components/cart/use-hydrated";
import { useProducts } from "@/components/product/use-products";
import { ProductCardSkeleton, ProductGrid } from "@/components/product/product-card";
import { buttonClass } from "@/components/ui/button";

export default function FavoritesPage() {
  const hydrated = useHydrated();
  const ids = useWishlist((s) => s.ids);
  const products = useProducts("ids", ids, hydrated);
  const loading = !hydrated || products === null;

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <Heart className="size-7 fill-coral-500 text-coral-500" /> Meus favoritos
          </h1>
          <p className="mt-1 text-sm text-ink-500">Salvos neste dispositivo. Volte quando quiser — avisamos das promoções.</p>
        </div>
        {hydrated && ids.length > 0 && (
          <button
            onClick={() => useWishlist.setState({ ids: [] })}
            className="flex items-center gap-1.5 text-sm font-semibold text-ink-500 transition hover:text-coral-600"
          >
            <Trash2 className="size-4" /> Limpar lista
          </button>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      ) : products.length === 0 ? (
        <div className="mx-auto max-w-md animate-fade-up rounded-3xl bg-white p-10 text-center shadow-[var(--shadow-card)] ring-1 ring-areia-200">
          <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-coral-50">
            <Heart className="size-9 text-coral-500" />
          </span>
          <h2 className="mt-5 text-xl font-extrabold">Sua lista está vazia</h2>
          <p className="mt-2 text-sm text-ink-500">Toque no coração dos produtos para guardar aqui o que você quer comprar depois.</p>
          <Link href="/produtos" className={buttonClass("primary", "lg", "mt-6")}>Explorar produtos</Link>
        </div>
      ) : (
        <ProductGrid products={products} />
      )}
    </div>
  );
}
