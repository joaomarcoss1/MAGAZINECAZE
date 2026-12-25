import { notFound, redirect } from "next/navigation";
import { getCategories } from "@/lib/catalog/repository";
import { SellerProductForm } from "../../product-form";
import { requireSeller, type MyProduct } from "../../seller-data";

export const dynamic = "force-dynamic";
const decimal = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(2).replace(".", ","));

export default async function EditSellerProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, seller } = await requireSeller(`/vendedor/produtos/${id}`);
  if (seller.status !== "aprovado") redirect("/vendedor");
  const { data } = await db.rpc("seller_products_mine");
  const product = ((data ?? []) as MyProduct[]).find((p) => p.id === id);
  if (!product) notFound();
  const categories = (await getCategories()).map(({ slug, name }) => ({ slug, name }));
  return (
    <div className="container-page max-w-3xl py-8">
      <h1 className="font-display text-3xl font-bold text-ink-900">Editar produto</h1>
      <div className="mt-6 rounded-2xl bg-white p-6 ring-1 ring-areia-200">
        <SellerProductForm categories={categories} initial={{
          id: product.id, title: product.title, subtitle: product.subtitle, description: product.description, type: product.type,
          categorySlug: product.category_slug, price: decimal(product.price_cents), compareAt: decimal(product.compare_at_cents),
          stock: product.stock === null ? "" : String(product.stock), highlights: product.highlights.join("\n"), imageUrl: product.image_url,
        }} />
      </div>
    </div>
  );
}
