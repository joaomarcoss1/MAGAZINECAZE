import Image from "next/image";
import type { ReactNode } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, ChevronRight, CircleHelp, GraduationCap, LayoutGrid, LibraryBig, ListChecks, ShoppingBag } from "lucide-react";
import { editorialDepartments, type EditorialDepartment } from "@/lib/catalog/editorial";

const departments = [
  { slug: "audio", detail: "Fones e acessórios" },
  { slug: "informatica", detail: "Teclados, mouses e webcams" },
  { slug: "estudos", detail: "Ferramentas para aprender" },
  { slug: "livros", detail: "Leitura e desenvolvimento" },
] as const;

const shortcuts = [
  { title: "Compras", links: [
    { href: "/selecao", label: "Seleção de parceiros", Icon: ShoppingBag },
    { href: "/colecao-vendas", label: "E-books da coleção", Icon: BookOpen },
  ] },
  { title: "Estudos", links: [
    { href: "/guias#veritas", label: "Estudar com o Veritas", Icon: GraduationCap },
    { href: "/guias#veritas-planos", label: "Planos do Veritas", Icon: ListChecks },
    { href: "/guias#guias-caze", label: "Guias do Magazine Cazé", Icon: LibraryBig },
  ] },
  { title: "Atendimento", links: [
    { href: "/ajuda", label: "Central de ajuda", Icon: CircleHelp },
  ] },
];

type DepartmentFilters = { department?: EditorialDepartment; query?: string };

export function EditorialLayout({ children, department, query }: DepartmentFilters & { children: ReactNode }) {
  return (
    <div className="grid w-full gap-5 px-4 pt-5 sm:gap-7 sm:pt-7 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-0 lg:p-0 xl:grid-cols-[20rem_minmax(0,1fr)]">
      <EditorialDepartments department={department} query={query} />
      <div className="mx-auto w-full min-w-0 max-w-[94rem] space-y-8 sm:space-y-10 lg:px-6 lg:pt-7 xl:px-8">
        {children}
      </div>
    </div>
  );
}

function EditorialDepartments({ department, query }: DepartmentFilters) {
  return (
    <aside className="min-w-0 lg:min-h-[calc(100svh-8rem)] lg:border-r lg:border-areia-300 lg:bg-areia-50">
      <details className="group rounded-2xl border border-areia-300 bg-white p-3 shadow-card lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-2 py-2 font-bold text-brand-950">
          <span className="flex items-center gap-2"><LayoutGrid className="size-4" aria-hidden /> Departamentos</span>
          <ChevronDown className="size-4 group-open:rotate-180 motion-safe:transition-transform" aria-hidden />
        </summary>
        <DepartmentLinks department={department} query={query} />
      </details>
      <div className="hidden lg:sticky lg:top-36 lg:block lg:max-h-[calc(100svh-9rem)] lg:overflow-y-auto lg:p-4 xl:px-5">
        <DepartmentLinks department={department} query={query} />
      </div>
    </aside>
  );
}

function DepartmentLinks({ department, query }: DepartmentFilters) {
  return (
    <>
      <nav aria-label="Explore por departamento">
        <h2 className="mb-4 hidden px-1 pt-1 text-lg font-extrabold text-brand-950 lg:block">Explore por departamento</h2>
        <ul className="grid grid-cols-2 gap-2 pt-2 lg:grid-cols-1 lg:gap-3 lg:pt-0">
          {departments.map(({ slug, detail }) => {
            const filter = new URLSearchParams({ categoria: slug });
            if (query) filter.set("q", query);
            return (
              <li key={slug} className="min-w-0">
                <Link prefetch={false} href={"/selecao?" + filter} aria-current={slug === department ? "page" : undefined}
                  className="storefront-action group flex min-w-0 items-center gap-2 rounded-2xl border border-areia-200 bg-areia-50 p-2 text-xs font-bold text-brand-950 hover:border-brand-300 hover:bg-white aria-[current=page]:border-brand-500 aria-[current=page]:bg-brand-50 sm:gap-3 sm:text-sm lg:min-h-20 lg:gap-2.5 xl:gap-3 xl:p-3">
                  <Image src={"/departamentos/" + slug + ".webp"} alt="" width={51} height={51}
                    className="size-7 shrink-0 rounded-lg object-cover sm:size-[2.45rem] lg:size-[2.8rem] xl:size-[3.15rem]" />
                  <span className="min-w-0 flex-1">
                    <span className="block lg:text-base">{editorialDepartments[slug]}</span>
                    <span className="mt-1 hidden text-xs font-normal leading-snug text-ink-700 lg:block">{detail}</span>
                  </span>
                  <ChevronRight className="storefront-arrow hidden size-4 shrink-0 sm:block" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <nav aria-label="Mais da vitrine" className="mt-4 space-y-4 border-t border-areia-200 pt-4">
        {shortcuts.map(({ title, links }) => (
          <div key={title}>
            <h3 className="mb-2 px-1 text-xs font-extrabold uppercase tracking-wider text-brand-800">{title}</h3>
            <ul className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {links.map(({ href, label, Icon }) => (
                <li key={href} className="min-w-0">
                  <Link href={href} className="storefront-action flex min-h-11 items-center gap-2 rounded-xl border border-areia-200 bg-white px-2.5 py-2 text-xs font-bold text-brand-950 hover:border-caja-500 hover:bg-caja-100 sm:text-sm">
                    <Icon className="size-4 shrink-0 text-brand-700" aria-hidden />
                    <span className="min-w-0 flex-1">{label}</span>
                    <ChevronRight className="hidden size-4 shrink-0 text-brand-700 lg:block" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}
