import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { editorialDepartments, editorialProducts, type EditorialProduct } from "@/lib/catalog/editorial";

export function EditorialProducts({ products, heading: Heading = "h3" }: { products: readonly EditorialProduct[]; heading?: "h2" | "h3" }) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
      {products.map(({ title, description, vendor, href, department, image, retailer }) => (
        <li key={title} className="storefront-card group flex flex-col overflow-hidden rounded-[1.35rem] border border-areia-300/80 bg-white shadow-card hover:border-brand-300 focus-within:border-brand-400">
          <div className="relative grid aspect-[16/10] place-items-center overflow-hidden border-b border-areia-200 bg-linear-to-br from-white via-areia-50 to-brand-50 p-5">
            <span className="absolute left-4 top-4 z-10 rounded-full border border-white bg-white/95 px-3 py-1.5 text-xs font-semibold text-brand-900">{editorialDepartments[department]}</span>
            <Image src={image} alt={title} width={600} height={600} sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 85vw" className="storefront-product-image size-full max-h-48 object-contain mix-blend-multiply" />
          </div>
          <div className="flex flex-1 flex-col p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">{vendor}</p>
            <Heading className="mt-1 text-xl font-bold leading-tight">{title}</Heading>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-700">{description}</p>
            <a href={href} className="storefront-action mt-5 inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-brand-100 bg-brand-50 px-4 text-sm font-semibold text-brand-900 hover:border-brand-400 hover:bg-brand-100">
              {retailer ? "Ver na loja " + retailer : "Ver no site da " + vendor} <ArrowUpRight className="storefront-arrow size-4" aria-hidden />
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function EditorialSelection() {
  return (
    <section id="selecao" aria-labelledby="selection-title" className="rounded-[1.6rem] border border-areia-200 bg-linear-to-br from-white/85 to-brand-50/60 p-4 sm:p-7">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="selection-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">Seleção para estudar e trabalhar</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-700">Consulte os detalhes e a disponibilidade na página de cada produto.</p>
        </div>
        <Link href="/selecao" prefetch={false} className="storefront-action group inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-200 bg-white px-4 text-sm font-semibold text-brand-800 hover:bg-brand-50">
          Explorar seleção <ArrowRight className="storefront-arrow size-4" aria-hidden />
        </Link>
      </div>
      <EditorialProducts products={editorialProducts} />
    </section>
  );
}
