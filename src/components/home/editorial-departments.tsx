import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ChevronRight, LayoutGrid } from "lucide-react";
import { editorialDepartments } from "@/lib/catalog/editorial";

const sections = Object.keys(editorialDepartments) as (keyof typeof editorialDepartments)[];

export function EditorialDepartments() {
  return (
    <aside className="self-start lg:sticky lg:top-36">
      <details open className="group rounded-2xl border border-areia-300 bg-white p-3 shadow-card">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-2 py-2 font-bold text-brand-950 lg:hidden">
          <span className="flex items-center gap-2"><LayoutGrid className="size-4" aria-hidden /> Departamentos</span>
          <ChevronDown className="size-4 group-open:rotate-180 motion-safe:transition-transform" aria-hidden />
        </summary>
        <nav aria-label="Explore por departamento">
          <h2 className="mb-3 hidden px-2 pt-2 font-bold text-brand-950 lg:block">Explore por departamento</h2>
          <div className="grid grid-cols-2 gap-2 pt-2 lg:grid-cols-1 lg:pt-0">
            {sections.map((slug) => (
              <Link key={slug} prefetch={false} href={"/selecao?categoria=" + slug}
                className="storefront-action group flex min-w-0 items-center gap-2 rounded-xl border border-areia-200 bg-areia-50 p-2 text-xs font-bold text-brand-950 hover:border-brand-300 hover:bg-white sm:gap-3 sm:text-sm">
                <Image src={"/departamentos/" + slug + ".webp"} alt="" width={64} height={64}
                  className="size-10 shrink-0 rounded-lg object-cover sm:size-14" />
                <span className="min-w-0 flex-1">{editorialDepartments[slug]}</span>
                <ChevronRight className="storefront-arrow hidden size-4 shrink-0 sm:block" aria-hidden />
              </Link>
            ))}
          </div>
        </nav>
      </details>
    </aside>
  );
}
