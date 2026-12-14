import Image from "next/image";
import Link from "next/link";
import { BookOpen, ChevronDown, ChevronRight, GraduationCap, LayoutGrid } from "lucide-react";
import { editorialDepartments } from "@/lib/catalog/editorial";

const departments = [
  { slug: "audio", detail: "Fones e acessórios" },
  { slug: "informatica", detail: "Teclados, mouses e webcams" },
  { slug: "estudos", detail: "Ferramentas para aprender" },
  { slug: "livros", detail: "Leitura e desenvolvimento" },
] as const;

export function EditorialDepartments() {
  return (
    <aside className="min-w-0 lg:rounded-3xl lg:border lg:border-areia-300 lg:bg-white/90 lg:shadow-card">
      <details open className="group rounded-2xl border border-areia-300 bg-white p-3 shadow-card lg:sticky lg:top-36 lg:max-h-[calc(100svh-10rem)] lg:overflow-y-auto lg:border-0 lg:bg-transparent lg:p-4 lg:shadow-none">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-2 py-2 font-bold text-brand-950 lg:hidden">
          <span className="flex items-center gap-2"><LayoutGrid className="size-4" aria-hidden /> Departamentos</span>
          <ChevronDown className="size-4 group-open:rotate-180 motion-safe:transition-transform" aria-hidden />
        </summary>
        <nav aria-label="Explore por departamento">
          <h2 className="mb-4 hidden px-1 pt-1 text-lg font-extrabold text-brand-950 lg:block">Explore por departamento</h2>
          <ul className="grid grid-cols-2 gap-2 pt-2 lg:grid-cols-1 lg:gap-3 lg:pt-0">
            {departments.map(({ slug, detail }) => (
              <li key={slug} className="min-w-0">
                <Link prefetch={false} href={"/selecao?categoria=" + slug}
                  className="storefront-action group flex min-w-0 items-center gap-2 rounded-2xl border border-areia-200 bg-areia-50 p-2 text-xs font-bold text-brand-950 hover:border-brand-300 hover:bg-white sm:gap-3 sm:text-sm lg:min-h-24 lg:gap-2.5 xl:gap-3 xl:p-3">
                  <Image src={"/departamentos/" + slug + ".webp"} alt="" width={72} height={72}
                    className="size-10 shrink-0 rounded-xl object-cover sm:size-14 lg:size-16 xl:size-[4.5rem]" />
                  <span className="min-w-0 flex-1">
                    <span className="block lg:text-base">{editorialDepartments[slug]}</span>
                    <span className="mt-1 hidden text-xs font-normal leading-snug text-ink-700 lg:block">{detail}</span>
                  </span>
                  <ChevronRight className="storefront-arrow hidden size-4 shrink-0 sm:block" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Mais da vitrine" className="mt-5 hidden space-y-2 border-t border-areia-200 pt-4 lg:block">
          <Link href="/guias#veritas" className="storefront-action flex items-center gap-3 rounded-2xl bg-brand-950 px-3 py-3 text-sm font-bold text-white hover:bg-brand-800">
            <GraduationCap className="size-5 text-caja-200" aria-hidden />
            Estudar com o Veritas
          </Link>
          <Link href="/colecao-vendas" className="storefront-action flex items-center gap-3 rounded-2xl bg-caja-100 px-3 py-3 text-sm font-bold text-brand-950 hover:bg-caja-200">
            <BookOpen className="size-5" aria-hidden />
            E-books da coleção
          </Link>
        </nav>
      </details>
    </aside>
  );
}
