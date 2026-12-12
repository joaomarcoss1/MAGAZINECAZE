import Link from "next/link";
import { notFound } from "next/navigation";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { BulkProductForm } from "./bulk-form";
import { Plus } from "lucide-react";
import { getAdminProductPage, getCategories } from "@/lib/catalog/repository";
import { pageSize, type CatalogParams } from "@/lib/catalog/pagination";
import { productTypeLabel } from "@/lib/catalog/types";
import { formatBRL, formatDate } from "@/lib/format";
import { ProductCover } from "@/components/product/product-cover";
import { adminCatalogParams, adminCatalogQuery, adminProductStatus } from "@/lib/catalog/admin-query";
import { Field, inputClass } from "@/components/ui/input";
import { Button, ButtonLink } from "@/components/ui/button";

export default async function AdminProducts({ searchParams }: {
  searchParams: Promise<CatalogParams & { status?: string | string[] }>;
}) {
  if (!isDemoMode && !canAccessArea(await getCurrentUser(), "catalogo")) notFound();
  const query = adminCatalogQuery(await searchParams);
  const page = query.page ?? 1;
  const [{ products, total }, categories] = await Promise.all([getAdminProductPage(query), getCategories()]);
  const href = (page: number) => "/admin/produtos?" + adminCatalogParams(query, page);
  const listing = (
    <ul className="divide-y divide-areia-200 overflow-hidden rounded-2xl border border-areia-200 bg-white">
        {products.map((p) => (
          <li key={p.id} className="flex items-center">
            {!isDemoMode && <input type="checkbox" name="produto" value={p.id} aria-label={"Selecionar " + p.title} className="ml-3 size-4" />}
            <Link href={`/admin/produtos/${p.id}`} className="flex min-w-0 flex-1 items-center gap-4 p-3 hover:bg-areia-50">
              <ProductCover product={p} size="thumb" className="size-14 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.title}</p>
                <p className="text-xs text-ink-400">{p.sku && p.sku + " · "}{productTypeLabel[p.type]} · {p.status === "archived" ? "Arquivado · " : p.status === "draft" ? "Rascunho · " : p.publishAt ? `Publicação: ${formatDate(p.publishAt)} · ` : ""} {p.soldCount.toLocaleString("pt-BR")} vendidos{p.stock !== null && ` · estoque ${p.stock}`}</p>
              </div>
              <span className="font-display font-extrabold">{formatBRL(p.priceCents)}</span>
            </Link>
          </li>
        ))}
    </ul>
  );
  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Produtos</h1>
        <Link href="/admin/produtos/importacoes" className="text-sm font-semibold text-brand-700 underline">Importar e exportar</Link>
        <ButtonLink href="/admin/produtos/novo" variant="buy" size="sm"><Plus className="size-4" /> Novo produto</ButtonLink>
      </div>
      <form className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-areia-200 bg-white p-4">
        <Field name="q" type="search" label="Nome ou SKU" defaultValue={query.q} maxLength={120} />
        <div>
          <label htmlFor="admin-cat" className="block text-sm font-medium">Categoria</label>
          <select id="admin-cat" className={inputClass} name="categoria" defaultValue={query.category ?? ""}>
            <option value="">Todas</option>
            {categories.map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="admin-type" className="block text-sm font-medium">Tipo</label>
          <select id="admin-type" className={inputClass} name="tipo" defaultValue={query.type ?? ""}>
            <option value="">Todos</option>
            {Object.entries(productTypeLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="admin-status" className="block text-sm font-medium">Situação</label>
          <select id="admin-status" className={inputClass} name="status" defaultValue={query.status ?? ""}>
            <option value="">Todas</option>
            {Object.entries(adminProductStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <Button type="submit">Filtrar produtos</Button>
        {adminCatalogParams(query).size > 0 && <Link href="/admin/produtos" className="self-center text-sm font-semibold underline">Limpar filtros</Link>}
      </form>
      <p className="mb-2 text-sm">{total.toLocaleString("pt-BR")} {total === 1 ? "produto" : "produtos"}</p>
      {!products.length && <p className="rounded-xl border border-areia-200 p-4 text-sm">Nenhum produto nesta página.</p>}
      {isDemoMode || products.length === 0 ? listing : <BulkProductForm categories={categories}>{listing}</BulkProductForm>}
      <nav aria-label="Paginação de produtos" className="mt-5 flex gap-4 text-sm">
        {page > 1 && <Link href={href(page - 1)}>Anterior</Link>}
        <span>Página {page}</span>
        {page * pageSize < total && <Link href={href(page + 1)}>Próxima</Link>}
      </nav>
    </div>
  );
}
