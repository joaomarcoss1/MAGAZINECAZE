import Link from "next/link";
import { ArrowRight, GraduationCap, Headphones, Laptop, LibraryBig } from "lucide-react";
import { editorialDepartments } from "@/lib/catalog/editorial";

const sections = [
  { slug: "audio", summary: "Fones para acompanhar aulas", icon: Headphones },
  { slug: "informatica", summary: "Acessórios para trabalho e estudo", icon: Laptop },
  { slug: "estudos", summary: "Ferramentas para aprender", icon: GraduationCap },
  { slug: "livros", summary: "Leitura, hábitos e carreira", icon: LibraryBig },
] as const;

export function EditorialDepartments() {
  return (
    <nav aria-label="Explore por departamento" className="rounded-2xl border border-violet-200 bg-white/90 p-3 shadow-card sm:p-4">
      <h2 className="mb-3 px-1 text-base font-bold text-brand-950">Explore por departamento</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {sections.map(({ slug, summary, icon: Icon }) => (
          <Link key={slug} data-department={slug} prefetch={false} href={"/selecao?categoria=" + slug}
            className="storefront-action storefront-department group flex min-w-0 flex-col items-center gap-2 rounded-xl px-2 py-4 text-center sm:p-4 lg:flex-row lg:gap-3 lg:text-left">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/20 sm:size-12"><Icon className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <strong className="block text-sm leading-tight sm:text-base">{editorialDepartments[slug]}</strong>
              <span className="mt-1 hidden text-xs leading-relaxed lg:block">{summary}</span>
            </span>
            <ArrowRight className="storefront-arrow hidden size-4 shrink-0 xl:block" aria-hidden />
          </Link>
        ))}
      </div>
    </nav>
  );
}
