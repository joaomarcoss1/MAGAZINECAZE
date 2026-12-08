import Link from "next/link";
import { ArrowRight, BookOpen, Headphones, Laptop } from "lucide-react";
import { editorialDepartments } from "@/lib/catalog/editorial";

const sections = [
  { slug: "audio", summary: "Fones para acompanhar aulas", icon: Headphones, color: "bg-brand-100 text-brand-900" },
  { slug: "informatica", summary: "Acessórios para trabalho e estudo", icon: Laptop, color: "bg-mandacaru-100 text-mandacaru-800" },
  { slug: "estudos", summary: "Ferramentas para aprender", icon: BookOpen, color: "bg-caja-100 text-sol-800" },
] as const;

export function EditorialDepartments() {
  return (
    <nav aria-label="Explore por departamento" className="grid gap-3 min-[640px]:grid-cols-3">
      {sections.map(({ slug, summary, icon: Icon, color }) => (
        <Link key={slug} prefetch={false} href={"/selecao?categoria=" + slug}
          className="group flex min-w-0 items-center gap-3 rounded-xl border border-areia-300/80 bg-white p-4 transition hover:border-brand-400 sm:gap-3 lg:p-5">
          <span className={"grid size-11 shrink-0 place-items-center rounded-xl " + color}><Icon className="size-5" aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <strong className="block text-sm leading-tight text-brand-950">{editorialDepartments[slug]}</strong>
            <span className="mt-1 block text-xs leading-relaxed text-ink-700">{summary}</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-brand-700 transition group-hover:translate-x-0.5 motion-reduce:transform-none" aria-hidden />
        </Link>
      ))}
    </nav>
  );
}
