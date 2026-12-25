import Link from "next/link";
import { SearchX, X } from "lucide-react";
import { getCategories, getProductPage, getCatalogFacets } from "@/lib/catalog/repository";
import type { ProductType } from "@/lib/catalog/types";
import { productTypeLabel } from "@/lib/catalog/types";
import { cn, formatBRL } from "@/lib/format";
import { CatalogGrid } from "./catalog-grid";
import { ProductCard } from "./product-card";
import { catalogQuery, pageSize, priceRanges, type CatalogParams } from "@/lib/catalog/pagination";
import { SortSelect } from "./sort-select";

export type { CatalogParams } from "@/lib/catalog/pagination";

export async function CatalogView({
  params,
  basePath,
  title,
  description,
}: {
  params: CatalogParams;
  basePath: string;
  title: string;
  description?: string;
}) {
  const query = catalogQuery(params);
  const { type, maxPrice, page = 1 } = query;
  const filters = {
    q: query.q, categoria: query.category, tipo: type, ordem: query.sort,
    atributo: query.attribute?.name, valor: query.attribute?.value,
    ate: maxPrice === undefined ? undefined : String(maxPrice),
  };
  const [categories, { products, total }, facets] = await Promise.all([
    getCategories(), getProductPage(query), getCatalogFacets(query),
  ]);

  const counts = new Map(facets.map((facet) => [`${facet.kind}:${facet.facet}`, facet.total]));
  const count = (kind: string, facet: string) => counts.get(`${kind}:${facet}`) ?? 0;
  const attributes = facets.filter((facet) => facet.kind === "attribute");
  // Atributos agrupados por nome (ex.: Cor → Azul, Preto), na ordem em que chegam.
  const attributeGroups = [...attributes.reduce((groups, option) => {
    groups.set(option.facet, [...(groups.get(option.facet) ?? []), option]);
    return groups;
  }, new Map<string, typeof attributes>())];

  const href = (patch: Partial<CatalogParams>) => {
    const merged = { ...filters, ...patch };
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (typeof v === "string" && v && !(k === "pagina" && v === "1")) sp.set(k, v);
    // A categoria já está no caminho em /categoria/[slug]
    if (basePath.startsWith("/categoria")) sp.delete("categoria");
    const s = sp.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  const categoryName = categories.find((c) => c.slug === query.category)?.name;
  const active = [
    !basePath.startsWith("/categoria") && query.category && { label: categoryName ?? query.category, remove: href({ categoria: undefined, pagina: undefined }) },
    type && { label: productTypeLabel[type], remove: href({ tipo: undefined, pagina: undefined }) },
    maxPrice !== undefined && { label: `Até ${formatBRL(maxPrice)}`, remove: href({ ate: undefined, pagina: undefined }) },
    query.attribute && { label: `${query.attribute.name}: ${query.attribute.value}`, remove: href({ atributo: undefined, valor: undefined, pagina: undefined }) },
  ].filter((filter): filter is { label: string; remove: string } => Boolean(filter));

  const chip = (active: boolean) =>
    cn(
      "block rounded-lg px-3 py-2 text-sm transition",
      active ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-700 hover:bg-areia-100",
    );

  return (
    <div className="container-page py-8">
      <nav className="mb-4 text-xs text-ink-500" aria-label="Trilha">
        <Link prefetch={false} href="/" className="hover:text-brand-700">Início</Link> <span className="mx-1">/</span>
        <span className="text-ink-700">{title}</span>
      </nav>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-ink-900">{title}</h1>
          <p className="mt-1 text-sm text-ink-500">
            {description ? `${description} · ` : ""}
            {total} {total === 1 ? "produto" : "produtos"}
          </p>
        </div>
        <SortSelect value={query.sort ?? "relevancia"} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-6">
          {!basePath.startsWith("/categoria") && (
            <div>
              <h2 className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-ink-500">Categorias</h2>
              <div className="scrollbar-none flex gap-1 overflow-x-auto lg:block lg:space-y-0.5">
                <Link prefetch={false} href={href({ categoria: undefined })} className={cn(chip(!query.category), "shrink-0")}>
                  Todas
                </Link>
                {categories.filter((c) => count("category", c.slug) > 0 || params.categoria === c.slug).map((c) => (
                  <Link prefetch={false} key={c.slug} href={href({ categoria: c.slug })} className={cn(chip(params.categoria === c.slug), "shrink-0")}>
                    {c.parentSlug ? "↳ " : ""}{c.name} ({count("category", c.slug)})
                  </Link>
                ))}
              </div>
            </div>
          )}
          <div>
            <h2 className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-ink-500">Formato</h2>
            <div className="scrollbar-none flex gap-1 overflow-x-auto lg:block lg:space-y-0.5">
              <Link prefetch={false} href={href({ tipo: undefined })} className={cn(chip(!type), "shrink-0")}>Todos</Link>
              {(Object.keys(productTypeLabel) as ProductType[]).filter((t) => count("type", t) > 0 || type === t).map((t) => (
                <Link prefetch={false} key={t} href={href({ tipo: t })} className={cn(chip(type === t), "shrink-0")}>
                  {productTypeLabel[t]} ({count("type", t)})
                </Link>
              ))}
            </div>
          </div>
          <div>
            <h2 className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-ink-500">Preço</h2>
            <div className="scrollbar-none flex gap-1 overflow-x-auto lg:block lg:space-y-0.5">
              <Link prefetch={false} href={href({ ate: undefined })} className={cn(chip(!maxPrice), "shrink-0")}>Qualquer valor</Link>
              {priceRanges.map((p) => (
                <Link prefetch={false} key={p} href={href({ ate: String(p) })} className={cn(chip(maxPrice === p), "shrink-0")}>
                  Até {formatBRL(p)} ({count("price", String(p))})
                </Link>
              ))}
            </div>
          </div>
          {attributeGroups.map(([name, options]) => (
            <details key={name} className="group" open={query.attribute?.name === name || attributeGroups.length <= 3}>
              <summary className="mb-2 cursor-pointer list-none px-3 text-xs font-bold uppercase tracking-wider text-ink-500">{name}</summary>
              <div className="scrollbar-none flex gap-1 overflow-x-auto lg:block lg:space-y-0.5">
                {options.map((option) => (
                  <Link prefetch={false} key={option.label} href={href({ atributo: option.facet, valor: option.label })}
                    className={cn(chip(query.attribute?.name === option.facet && query.attribute.value === option.label), "shrink-0")}>
                    {option.label} ({option.total})
                  </Link>
                ))}
              </div>
            </details>
          ))}
        </aside>

        <div>
          {query.q && (
            <p className="mb-4 text-sm text-ink-500">
              Resultados para <strong className="text-ink-900">“{query.q}”</strong>
            </p>
          )}
          {active.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Filtros ativos">
              {active.map((filter) => (
                <Link prefetch={false} key={filter.label} href={filter.remove} aria-label={`Remover filtro ${filter.label}`}
                  className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm text-ink-900 ring-1 ring-areia-300 hover:ring-brand-400">
                  {filter.label} <X className="size-3.5" aria-hidden />
                </Link>
              ))}
              <Link prefetch={false} href={basePath} className="text-sm font-semibold text-brand-700 hover:underline">Limpar filtros</Link>
            </div>
          )}
          {products.length ? (
            <CatalogGrid key={href({ pagina: String(page) })} page={page} total={total} filters={filters}
              initialIds={products.map((product) => product.id)}>
              {products.map((product) => <ProductCard key={product.id} product={product} />)}
            </CatalogGrid>
          ) : (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-areia-300 bg-white py-16 text-center">
              <SearchX className="size-12 text-ink-200" />
              <p className="mt-4 font-bold text-ink-900">Nenhum produto encontrado</p>
              <p className="mt-1 text-sm text-ink-500">Tente outros termos ou remova alguns filtros.</p>
              <Link prefetch={false} href={basePath} className="mt-4 text-sm font-semibold text-brand-600 hover:underline">
                Limpar filtros
              </Link>
            </div>
          )}
          {(page > 1 || page * pageSize < total) && (
            <nav aria-label="Paginação do catálogo" className="mt-6 flex items-center justify-center gap-5 text-sm">
              {page > 1 && <Link prefetch={false} href={href({ pagina: String(page - 1) })}>Anterior</Link>}
              <span>Página {page}</span>
              {page * pageSize < total && <Link prefetch={false} className="hidden sm:inline" href={href({ pagina: String(page + 1) })}>Próxima</Link>}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
