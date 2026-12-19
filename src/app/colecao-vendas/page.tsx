import type { Metadata } from "next";
import { SalesEbookCards } from "@/components/home/sales-ebook-spotlight";
import { salesEbookPriceCents, salesEbooks } from "@/lib/catalog/colecao-vendas";
import { formatBRL } from "@/lib/format";
import { isEditorialOnly } from "@/lib/env";

export const metadata: Metadata = {
  title: "Coleção Venda Mais. Venda Melhor.",
  description: "Conheça 20 e-books selecionados sobre vendas, marketing, negociação e comércio online.",
  alternates: { canonical: "/colecao-vendas" },
};

export default function SalesCollectionPage() {
  return (
    <div className="container-page space-y-7 py-8 sm:py-12">
      <section className="storefront-campaign rounded-3xl px-6 py-9 text-white sm:px-10">
        <h1 className="font-serif text-4xl sm:text-6xl">Venda Mais. Venda Melhor.</h1>
        <p className="mt-3 text-base text-brand-100">
          {salesEbooks.length} e-books selecionados
          {!isEditorialOnly(process.env) && " · " + formatBRL(salesEbookPriceCents) + " por título"}
        </p>
        <p className="mt-3 text-sm font-semibold text-caja-200">Compras da coleção em breve.</p>
      </section>
      <section aria-labelledby="colecao-titulos">
        <h2 id="colecao-titulos" className="mb-4 text-2xl font-extrabold">Títulos da coleção</h2>
        <SalesEbookCards />
      </section>
    </div>
  );
}
