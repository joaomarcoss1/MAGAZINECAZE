import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, FileText, Gift } from "lucide-react";
import { JsonLd } from "@/components/ui/json-ld";
import { HotmartEbookCard, TrustBar } from "@/components/home/hotmart-shelf";
import { hotmartEbookBySlug, hotmartEbookPriceCents, hotmartEbooks } from "@/lib/catalog/hotmart-ebooks";
import { store } from "@/lib/config";
import { formatBRL } from "@/lib/format";

export const dynamicParams = false;
export const generateStaticParams = () => hotmartEbooks.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: PageProps<"/ebook/[slug]">): Promise<Metadata> {
  const book = hotmartEbookBySlug((await params).slug);
  if (!book) return {};
  return {
    title: book.title + " · e-book",
    description: book.pitch,
    alternates: { canonical: "/ebook/" + book.slug },
    openGraph: { title: book.title, description: book.pitch, images: [book.image] },
  };
}

export default async function EbookPage({ params }: PageProps<"/ebook/[slug]">) {
  const book = hotmartEbookBySlug((await params).slug);
  if (!book) notFound();
  const price = formatBRL(hotmartEbookPriceCents);
  const related = hotmartEbooks.filter((item) => item.slug !== book.slug && item.area === book.area)
    .concat(hotmartEbooks.filter((item) => item.area !== book.area)).slice(0, 5);

  return (
    <div className="container-page space-y-8 pb-24 pt-6 sm:pt-8 md:pb-8">
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Product", name: book.title, description: book.pitch,
        image: new URL(book.image, store.url).href, brand: { "@type": "Brand", name: "Coleção Alyson Barbosa" },
        offers: { "@type": "Offer", price: (hotmartEbookPriceCents / 100).toFixed(2), priceCurrency: "BRL", availability: "https://schema.org/InStock", url: book.checkoutUrl },
      }} />
      <nav aria-label="Trilha" className="flex flex-wrap items-center gap-1 text-xs text-ink-500">
        <Link href="/" className="hover:underline">Início</Link><ChevronRight className="size-3" aria-hidden />
        <Link href="/#lancamentos" className="hover:underline">Lançamentos</Link><ChevronRight className="size-3" aria-hidden />
        <span className="text-ink-700">{book.area}</span>
      </nav>

      <article className="grid gap-6 rounded-3xl border border-areia-300 bg-white p-4 sm:p-8 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] md:gap-10">
        <div className="rounded-2xl bg-areia-100 p-6 sm:p-8">
          <Image src={book.image} alt={"Capa do e-book " + book.title} width={440} height={632} preload
            sizes="(min-width: 768px) 260px, 60vw" className="mx-auto w-[70%] rounded-md shadow-[0_24px_40px_-18px_rgba(7,21,40,.6)] md:w-full" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-coral-600">{book.kicker}</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold leading-tight text-brand-950 sm:text-4xl">{book.title}</h1>
          <p className="mt-1 text-sm text-ink-700">Dr. Alyson Barbosa</p>
          <p className="mt-4 text-base leading-relaxed text-ink-700">{book.pitch}</p>
          <ul className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-brand-900">
            <li className="flex items-center gap-1.5 rounded-full bg-areia-100 px-3 py-1.5"><FileText className="size-3.5" aria-hidden /> PDF · {book.pages} páginas</li>
            {book.bonus && <li className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800"><Gift className="size-3.5" aria-hidden /> {book.bonus}</li>}
          </ul>

          <div className="mt-6 rounded-2xl border border-areia-300 bg-areia-50 p-4 sm:p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">Preço do e-book</p>
            <p className="text-3xl font-extrabold text-brand-950 sm:text-4xl">{price}</p>
            <a href={book.checkoutUrl} rel="noopener"
              className="storefront-action btn-shine mt-4 flex min-h-12 w-full items-center justify-center rounded-xl bg-sol-700 px-5 text-base font-extrabold text-white hover:bg-sol-800 sm:w-auto sm:min-w-64">
              Comprar agora
            </a>
            <p className="mt-3 text-xs leading-relaxed text-ink-700">
              Você será levado à página de pagamento da Hotmart. Depois da confirmação, a Hotmart envia o acesso ao e-mail informado na compra.
            </p>
          </div>
        </div>
      </article>

      <TrustBar />

      <section aria-labelledby="relacionados">
        <h2 id="relacionados" className="mb-4 text-xl font-extrabold text-brand-950 sm:text-2xl">Outros lançamentos da coleção</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {related.map((item) => <HotmartEbookCard key={item.slug} book={item} />)}
        </ul>
      </section>

      {/* Barra fixa de compra no celular, como nos grandes marketplaces */}
      <div className="fixed inset-x-0 bottom-16 z-30 flex items-center gap-3 border-t border-areia-300 bg-white/95 px-4 py-2.5 backdrop-blur md:hidden">
        <p className="min-w-0 flex-1 leading-tight"><span className="block truncate text-xs text-ink-700">{book.title}</span><strong className="text-lg text-brand-950">{price}</strong></p>
        <a href={book.checkoutUrl} rel="noopener" className="inline-flex min-h-11 items-center rounded-xl bg-sol-700 px-5 text-sm font-extrabold text-white">Comprar</a>
      </div>
    </div>
  );
}
