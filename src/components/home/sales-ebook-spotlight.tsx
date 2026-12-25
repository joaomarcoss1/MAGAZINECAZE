import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { salesEbookPriceCents, salesEbooks } from "@/lib/catalog/colecao-vendas";
import { formatBRL } from "@/lib/format";
import { isEditorialOnly } from "@/lib/env";

export function SalesEbookCards({ featured = false }: { featured?: boolean }) {
  const books = featured ? salesEbooks.slice(0, 5) : salesEbooks;
  const showPrice = !isEditorialOnly(process.env);

  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5 xl:gap-4">
      {books.map((book) => (
        <li key={book.volume} id={featured ? undefined : "volume-" + book.volume} className="storefront-card min-w-0 scroll-mt-50 overflow-hidden rounded-2xl bg-white shadow-card">
          <div className="bg-areia-100 p-2 sm:p-4">
            <Image src={book.image} alt={book.title} width={600} height={862}
              sizes="(min-width: 1280px) 168px, (min-width: 768px) 21.7vw, 32.2vw"
              className="mx-auto aspect-[2/3] w-[56%] rounded-md object-contain" />
          </div>
          <div className="space-y-2 p-3 sm:p-4">
            <p className="text-xs font-semibold text-brand-700">{book.topic}</p>
            <h3 className="text-sm font-bold leading-tight text-brand-950 sm:text-base">{book.title}</h3>
            <p className="text-xs text-ink-500">PDF · {book.pages} páginas</p>
            {showPrice && <p className="text-base font-extrabold text-brand-950 sm:text-xl">{formatBRL(salesEbookPriceCents)}</p>}
            {featured && <Link href={"/colecao-vendas#volume-" + book.volume} className="inline-flex min-h-9 items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline sm:text-sm">
              Ver e-book <ArrowRight className="size-3.5" aria-hidden />
            </Link>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SalesEbookSpotlight() {
  return (
    <section aria-labelledby="ebooks-destaque" className="rounded-3xl border border-areia-300 bg-white/95 p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="ebooks-destaque" className="text-2xl font-extrabold tracking-tight text-brand-950 sm:text-3xl">E-books em destaque</h2>
          <p className="mt-1 text-sm text-ink-700">Coleção Venda Mais. Venda Melhor. · Compras em breve.</p>
        </div>
        <Link href="/colecao-vendas" className="storefront-action inline-flex min-h-11 items-center gap-2 rounded-xl bg-caja-200 px-4 text-sm font-bold text-brand-950 hover:bg-caja-300">
          Ver os 20 e-books <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <SalesEbookCards featured />
    </section>
  );
}
