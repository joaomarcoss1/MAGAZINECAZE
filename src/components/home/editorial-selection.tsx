import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { editorialDepartments, editorialProducts, type EditorialProduct } from "@/lib/catalog/editorial";

export function EditorialProducts({ products, heading: Heading = "h3" }: { products: readonly EditorialProduct[]; heading?: "h2" | "h3" }) {
  return (
    <ul className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 xl:gap-5">
      {products.map(({ title, description, vendor, href, department, image, retailer }) => (
        <li key={title} data-department={department} className="storefront-card group flex min-w-0 flex-col overflow-hidden rounded-[1.35rem] border border-areia-300/80 bg-white shadow-card hover:border-brand-300 focus-within:border-brand-400">
          <div className="storefront-product-stage relative grid aspect-[1/1] place-items-center overflow-hidden p-4 sm:aspect-[16/11]">
            <span className="storefront-department-badge absolute left-2 top-2 z-10 rounded-full px-2.5 py-1 text-xs font-semibold sm:left-4 sm:top-4">{editorialDepartments[department]}</span>
            <Image src={image} alt={title} width={600} height={600} sizes="(min-width: 1280px) 280px, (min-width: 768px) 32vw, (min-width: 380px) 48vw, 90vw" className="storefront-product-image size-full max-h-48 object-contain mix-blend-multiply" />
          </div>
          <div className="flex flex-1 flex-col p-3 sm:p-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">{vendor}</p>
            <Heading className="mt-1 text-sm font-bold leading-tight sm:text-lg">{title}</Heading>
            <p className="mt-2 flex-1 text-xs leading-relaxed sm:text-sm text-ink-700">{description}</p>
            <a href={href} className="storefront-action storefront-product-link mt-4 inline-flex min-h-11 w-full items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold sm:px-3 sm:text-sm">
              {retailer ? "Ver na loja " + retailer : "Ver no site da " + vendor} <ArrowUpRight className="storefront-arrow size-4 shrink-0" aria-hidden />
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function EditorialSelection() {
  return (
    <section id="selecao" aria-labelledby="selection-title" className="rounded-[1.6rem] border border-violet-200 bg-white/70 p-3 sm:p-6">
      <div className="storefront-campaign mb-5 flex flex-wrap items-end justify-between gap-4 rounded-2xl p-5 text-white sm:p-7">
        <div>
          <h2 id="selection-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">Seleção para estudar e trabalhar</h2>
          <p className="mt-2 text-sm leading-relaxed text-violet-100">{editorialProducts.length} produtos para descobrir. Consulte a disponibilidade nos sites parceiros.</p>
        </div>
        <Link href="/selecao" prefetch={false} className="storefront-action group inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-200 bg-white px-4 text-sm font-semibold text-brand-800 hover:bg-brand-50">
          Explorar seleção <ArrowRight className="storefront-arrow size-4" aria-hidden />
        </Link>
      </div>
      <EditorialProducts products={editorialProducts} />
    </section>
  );
}
