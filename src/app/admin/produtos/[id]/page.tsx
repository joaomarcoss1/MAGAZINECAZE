import Link from "next/link";
import { notFound } from "next/navigation";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { getCategories, rowToProduct } from "@/lib/catalog/repository";
import { products as seedProducts } from "@/lib/catalog/seed";
import { createAdminClient } from "@/lib/supabase/server";
import type { Product } from "@/lib/catalog/types";
import type { ProductSupplier, Supplier } from "@/lib/suppliers";
import { ProductImageUpload } from "@/components/admin/product-image-upload";
import { ProductForm } from "@/components/admin/product-form";
import { ProductSupplierForm } from "@/components/admin/product-supplier-form";
import { isDemoMode } from "@/lib/config";
import { DuplicateProductForm } from "@/components/admin/duplicate-product-form";

async function load(id: string): Promise<Product | null> {
  const db = createAdminClient();
  if (!db) return seedProducts.find((p) => p.id === id) ?? null;
  const { data } = await db.from("products").select("*").eq("id", id).maybeSingle();
  return data ? rowToProduct(data) : null;
}

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!isDemoMode && !canAccessArea(user, "catalogo")) notFound();
  const { id } = await params;
  const product = id === "novo" ? null : await load(id);
  if (id !== "novo" && !product) notFound();

  const db = user?.role === "admin" && product?.type === "fisico" ? createAdminClient() : null;
  const [categories, suppliers, linked] = await Promise.all([
    getCategories(),
    db?.from("suppliers").select("id,name,active").order("name").returns<Pick<Supplier, "id" | "name" | "active">[]>(),
    db?.from("product_suppliers").select("supplier_id,supplier_sku,unit_cost_cents,dispatch_days,target_margin_bps").eq("product_id", id).maybeSingle<ProductSupplier>(),
  ]);
  return (
    <div>
      <h1 className="mb-6 text-3xl font-extrabold">{product ? "Editar produto" : "Novo produto"}</h1>
      {!isDemoMode && product && ["curso", "preparatorio"].includes(product.type) &&
        <Link href={"/admin/cursos/" + product.id} className="mb-5 inline-block font-semibold underline">Gerenciar módulos e aulas</Link>}
      {user?.role === "admin" && product && <Link href={"/admin/avaliacoes/" + product.id} className="mb-5 mr-4 inline-block font-semibold underline">Moderar avaliações</Link>}
      {!isDemoMode && product && (
        <div className="mb-6 space-y-3">
          <Link href={"/admin/produtos/" + product.id + "/previa"} className="font-semibold text-brand-700 underline">Abrir prévia</Link>
          <Link href={"/admin/produtos/" + product.id + "/historico"} className="ml-4 font-semibold text-brand-700 underline">Histórico</Link>
          <DuplicateProductForm id={product.id} />
        </div>
      )}
      <ProductForm product={product} categories={categories} readOnly={isDemoMode} />
      {product?.type === "fisico" && db && (
        <section className="mt-6 space-y-3 rounded-2xl border border-areia-200 bg-white p-5">
          <h2 className="text-xl font-bold">Fornecedor de dropshipping</h2>
          <Link href="/admin/fornecedores" className="inline-block text-sm font-semibold text-brand-700 underline">Gerenciar fornecedores</Link>
          {suppliers?.error || linked?.error ? <p role="alert">Não foi possível carregar o vínculo do fornecedor.</p> :
            suppliers?.data && (linked?.data || suppliers.data.some((supplier) => supplier.active)) ? (
              <ProductSupplierForm productId={product.id} suppliers={suppliers.data} linked={linked?.data ?? null} />
            ) : <p className="text-sm text-ink-600">Cadastre um fornecedor ativo para vincular este produto.</p>}
        </section>
      )}
      {product && !isDemoMode && <ProductImageUpload productId={product.id} />}
    </div>
  );
}
