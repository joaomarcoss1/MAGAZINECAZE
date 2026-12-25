import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { MapPin } from "lucide-react";
import { getProductsByKeys } from "@/lib/catalog/repository";
import { createPublicClient } from "@/lib/supabase/server";
import { ProductCard } from "@/components/product/product-card";

export const revalidate = 300;

type PublicSeller = { id: string; slug: string; store_name: string; about: string; city: string; state: string; created_at: string; products_total: number };

const loadSeller = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{3,48}$/.test(slug)) return null;
  const db = createPublicClient();
  if (!db) return null;
  const { data } = await db.rpc("public_seller", { p_slug: slug }).maybeSingle<PublicSeller>();
  if (!data) return null;
  const { data: ids } = await db.rpc("public_seller_product_ids", { p_slug: slug, p_limit: 50 });
  return { seller: data, products: await getProductsByKeys("id", (ids ?? []) as string[]) };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const found = await loadSeller((await params).slug);
  if (!found) return { title: "Loja não encontrada", robots: { index: false } };
  return {
    title: `${found.seller.store_name} na Magazine Cazé`,
    description: found.seller.about || `Produtos de ${found.seller.store_name}, de ${found.seller.city}/${found.seller.state}.`,
    alternates: { canonical: `/loja/${found.seller.slug}` },
  };
}

export default async function SellerStore({ params }: { params: Promise<{ slug: string }> }) {
  const found = await loadSeller((await params).slug);
  if (!found) notFound();
  const { seller, products } = found;
  return (
    <div className="container-page space-y-8 py-8">
      <header className="rounded-2xl bg-white p-6 ring-1 ring-areia-200 sm:p-8">
        <p className="text-sm text-ink-600">Loja parceira</p>
        <h1 className="font-display text-3xl font-bold text-ink-900">{seller.store_name}</h1>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-700"><MapPin className="size-4" aria-hidden /> {seller.city}/{seller.state}</p>
        {seller.about && <p className="mt-3 max-w-2xl whitespace-pre-line text-ink-700">{seller.about}</p>}
      </header>
      <section aria-label="Produtos da loja">
        <h2 className="mb-4 text-lg font-bold text-ink-900">{products.length} {products.length === 1 ? "produto" : "produtos"}</h2>
        {products.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => <li key={product.id}><ProductCard product={product} /></li>)}
          </ul>
        ) : <p className="text-ink-700">Esta loja ainda não tem produtos publicados.</p>}
      </section>
    </div>
  );
}
