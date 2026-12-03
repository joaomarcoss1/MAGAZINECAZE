import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProductsByIds } from "@/lib/catalog/repository";
import { ProductCard } from "@/components/product/product-card";
import { WishlistButton } from "@/components/product/wishlist-button";

export const metadata: Metadata = { title: "Lista de desejos", robots: { index: false } };
const pageSize = 24;

export default async function WishlistPage({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const db = await createClient();
  const auth = await db?.auth.getUser();
  if (!db || !auth?.data.user) redirect("/entrar?next=/conta/desejos");
  const pageNumber = Number((await searchParams).pagina);
  const page = Number.isSafeInteger(pageNumber) && pageNumber >= 1 ? Math.min(pageNumber, 1000) : 1;
  const start = (page - 1) * pageSize;
  const result = await db.from("customer_wishlist").select("product_id", { count: "exact" })
    .order("created_at", { ascending: false }).order("product_id").range(start, start + pageSize - 1);
  const entries = result.data ?? [];
  const products = new Map((await getProductsByIds(entries.map((entry) => entry.product_id))).map((product) => [product.id, product]));

  return (
    <div className="container-page space-y-6 py-10">
      <Link href="/conta" className="text-sm font-semibold underline">Minha conta</Link>
      <h1 className="text-3xl font-extrabold">Lista de desejos</h1>
      {result.error && <p role="alert">Não foi possível consultar a lista de desejos.</p>}
      {!result.error && entries.length === 0 && <p>Nenhum produto nesta página. <Link href="/produtos" className="font-semibold underline">Explorar a loja</Link></p>}
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {entries.map(({ product_id }) => {
          const product = products.get(product_id);
          return (
            <li key={product_id} className="flex flex-col gap-3">
              {product ? <ProductCard product={product} /> : <p className="rounded-xl border p-4">Produto indisponível</p>}
              <WishlistButton productId={product_id} returnPath="/conta/desejos" initialSaved />
            </li>
          );
        })}
      </ul>
      <nav aria-label="Páginas da lista" className="flex gap-4 text-sm font-semibold">
        {page > 1 && <Link href={"/conta/desejos?pagina=" + (page - 1)} className="underline">Anterior</Link>}
        {(result.count ?? 0) > start + pageSize && <Link href={"/conta/desejos?pagina=" + (page + 1)} className="underline">Próxima</Link>}
      </nav>
    </div>
  );
}
