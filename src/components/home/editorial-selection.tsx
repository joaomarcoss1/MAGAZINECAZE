import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { editorialDepartments, editorialProducts, type EditorialProduct } from "@/lib/catalog/editorial";

export function EditorialProducts({ products, heading: Heading = "h3" }: { products: readonly EditorialProduct[]; heading?: "h2" | "h3" }) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
      {products.map(({ title, description, vendor, href, department, image }) => (
        <li key={title} className="group flex flex-col overflow-hidden rounded-[1.25rem] border border-areia-300/80 bg-white shadow-[var(--shadow-card)] transition-colors hover:border-brand-300">
          <div className="relative grid aspect-[16/10] place-items-center overflow-hidden border-b border-areia-200 bg-white p-5">
            <span className="absolute left-4 top-4 z-10 rounded-full bg-areia-100 px-3 py-1.5 text-xs font-semibold text-brand-900">{editorialDepartments[department]}</span>
            <Image src={image} alt={title} width={600} height={600} sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 85vw" className="size-full max-h-48 object-contain transition-transform duration-300 group-hover:scale-[1.035] motion-reduce:transform-none" />
          </div>
          <div className="flex flex-1 flex-col p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">{vendor}</p>
            <Heading className="mt-1 text-xl font-bold leading-tight">{title}</Heading>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-700">{description}</p>
            <a href={href} className="mt-5 inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-brand-200 px-4 text-sm font-semibold text-brand-900 transition hover:border-brand-500 hover:bg-brand-50">
              Ver no site da {vendor} <ArrowUpRight className="size-4" aria-hidden />
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function EditorialSelection() {
  return (
    <section id="selecao" aria-labelledby="selection-title">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="selection-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">Seleção para estudar e trabalhar</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-700">Consulte os detalhes e a disponibilidade no site de cada fabricante.</p>
        </div>
        <Link href="/selecao" prefetch={false} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 hover:underline">
          Explorar seleção <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <EditorialProducts products={editorialProducts} />
    </section>
  );
}
