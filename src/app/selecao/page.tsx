import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { EditorialProducts } from "@/components/home/editorial-selection";
import { editorialDepartment, editorialDepartments, findEditorialProducts } from "@/lib/catalog/editorial";

type SelectionParams = { q?: string | string[]; categoria?: string | string[] };
type Props = { searchParams: Promise<SelectionParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q, categoria } = await searchParams;
  return {
    title: "Seleção Magazine Cazé",
    description: "Descubra produtos para estudar e trabalhar e consulte os produtos nos sites dos fabricantes e varejistas.",
    alternates: { canonical: "/selecao" },
    ...((q || categoria) && { robots: { index: false, follow: true } }),
  };
}

export default async function SelectionPage({ searchParams }: Props) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const department = editorialDepartment(typeof params.categoria === "string" ? params.categoria : undefined);
  const products = findEditorialProducts(query, department);
  const departments = [["", "Todos"], ...Object.entries(editorialDepartments)];

  return (
    <div className="container-page space-y-7 py-8 sm:py-12">
      <div className="overflow-hidden rounded-[1.6rem] border border-brand-800 bg-[radial-gradient(ellipse_at_90%_12%,var(--color-brand-700),var(--color-brand-950)_68%)] px-6 py-9 text-white shadow-lift sm:px-10">
        <h1 className="storefront-enter font-serif text-4xl font-normal tracking-tight sm:text-6xl">Seleção Magazine Cazé</h1>
        <p className="storefront-enter storefront-delay-1 mt-3 max-w-lg text-brand-100">Ferramentas para estudar e trabalhar, com links para fabricantes e varejistas.</p>
      </div>
      <div className="space-y-4 rounded-2xl border border-areia-200 bg-white/90 p-4 shadow-card sm:p-5">
        <form action="/selecao" role="search" aria-label="Filtrar seleção" className="storefront-search flex w-full max-w-xl items-center gap-2 rounded-xl border border-areia-300 bg-white p-1.5">
          {department && <input type="hidden" name="categoria" value={department} />}
          <input name="q" type="search" aria-label="Buscar na seleção" placeholder="Nome, marca ou categoria" defaultValue={query} maxLength={100} className="min-h-10 min-w-0 flex-1 px-3 text-sm text-ink-900 placeholder:text-ink-500" />
          <button type="submit" className="storefront-action inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand-800 px-4 text-sm font-semibold text-white hover:bg-brand-700"><Search className="size-4" aria-hidden />Buscar</button>
        </form>
        <nav aria-label="Departamentos da seleção" className="flex flex-wrap gap-2">
          {departments.map(([slug, label]) => {
            const selected = (department ?? "") === slug;
            const filter = new URLSearchParams();
            if (slug) filter.set("categoria", slug);
            if (query) filter.set("q", query);
            return <Link key={label} prefetch={false} href={filter.size ? "/selecao?" + filter : "/selecao"} aria-current={selected ? "page" : undefined}
              className={selected ? "storefront-action inline-flex min-h-10 items-center rounded-full bg-brand-900 px-4 text-sm font-semibold text-white" : "storefront-action inline-flex min-h-10 items-center rounded-full border border-brand-200 bg-white px-4 text-sm font-semibold text-brand-800 hover:bg-brand-50"}>
              {label}
            </Link>;
          })}
        </nav>
      </div>
      <section aria-label="Resultados da seleção" key={JSON.stringify([department, query])} className="storefront-enter space-y-4">
        <p className="text-sm font-semibold text-ink-700">{products.length === 1 ? "1 produto" : `${products.length} produtos`}</p>
        {products.length ? <EditorialProducts products={products} heading="h2" /> : (
          <div className="rounded-2xl border border-areia-300 bg-white p-7">
            <h2 className="text-xl font-semibold">Nenhum produto encontrado</h2>
            <Link href="/selecao" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">Ver toda a seleção</Link>
          </div>
        )}
      </section>
    </div>
  );
}
