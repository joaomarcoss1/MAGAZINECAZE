import { redirect } from "next/navigation";
import { getCategories } from "@/lib/catalog/repository";
import { SellerProductForm } from "../../product-form";
import { requireSeller } from "../../seller-data";

export const dynamic = "force-dynamic";

export default async function NewSellerProduct() {
  const { seller } = await requireSeller("/vendedor/produtos/novo");
  if (seller.status !== "aprovado") redirect("/vendedor");
  const categories = (await getCategories()).map(({ slug, name }) => ({ slug, name }));
  return (
    <div className="container-page max-w-3xl py-8">
      <h1 className="font-display text-3xl font-bold text-ink-900">Novo produto</h1>
      <div className="mt-6 rounded-2xl bg-white p-6 ring-1 ring-areia-200"><SellerProductForm categories={categories} /></div>
    </div>
  );
}
