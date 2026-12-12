import Link from "next/link";
import { ArrowRight, GraduationCap, Headphones, Laptop, LibraryBig } from "lucide-react";
import { editorialDepartments } from "@/lib/catalog/editorial";

const sections = [
  { slug: "audio", summary: "Fones para acompanhar aulas", icon: Headphones, color: "bg-brand-100 text-brand-900" },
  { slug: "informatica", summary: "Acessórios para trabalho e estudo", icon: Laptop, color: "bg-mandacaru-100 text-mandacaru-800" },
  { slug: "estudos", summary: "Ferramentas para aprender", icon: GraduationCap, color: "bg-caja-100 text-sol-800" },
  { slug: "livros", summary: "Leitura, hábitos e carreira", icon: LibraryBig, color: "bg-coral-50 text-sol-900" },
] as const;

export function EditorialDepartments() {
  return (
    <nav aria-label="Explore por departamento" className="rounded-2xl border border-areia-300/80 bg-white/80 p-3 shadow-card sm:p-4">
      <h2 className="mb-3 px-1 text-base font-bold text-brand-950">Explore por departamento</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {sections.map(({ slug, summary, icon: Icon, color }) => (
          <Link key={slug} prefetch={false} href={"/selecao?categoria=" + slug}
            className="storefront-action group flex min-w-0 flex-col items-center gap-2 rounded-xl border border-areia-200 bg-areia-50 px-1 py-3 text-center hover:border-brand-300 hover:bg-white sm:p-4 lg:flex-row lg:gap-3 lg:text-left">
            <span className={"grid size-10 shrink-0 place-items-center rounded-full sm:size-12 " + color}><Icon className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <strong className="block text-[.7rem] leading-tight sm:text-sm text-brand-950">{editorialDepartments[slug]}</strong>
              <span className="mt-1 hidden text-xs leading-relaxed lg:block text-ink-700">{summary}</span>
            </span>
            <ArrowRight className="storefront-arrow hidden size-4 shrink-0 text-brand-700 xl:block" aria-hidden />
          </Link>
        ))}
      </div>
    </nav>
  );
}
