import { ExternalLink, ShieldCheck } from "lucide-react";
import type { Product } from "@/lib/catalog/types";
import { ProductRail } from "@/components/product/product-card";

const stores = [
  { name: "Amazon", cls: "bg-ink-900 text-white" },
  { name: "KaBuM!", cls: "bg-sol-500 text-white" },
];

export function PartnersShowcase({ products }: { products: Product[] }) {
  return (
    <section className="rounded-3xl bg-gradient-to-br from-brand-50 via-white to-areia-100 p-5 ring-1 ring-brand-100 sm:p-8">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-brand-600">
            <ShieldCheck className="size-4" /> Lojas parceiras oficiais
          </p>
          <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">Achadinhos para estudar melhor</h2>
          <p className="mt-1 max-w-xl text-sm text-ink-500">
            Produtos reais, com foto e preço de referência das lojas parceiras. Você finaliza a compra direto na loja, com a garantia dela.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {stores.map((s) => (
            <span key={s.name} className={`rounded-lg px-3 py-1.5 text-xs font-extrabold shadow-sm ${s.cls}`}>{s.name}</span>
          ))}
        </div>
      </div>
      <ProductRail products={products} />
      <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-400">
        <ExternalLink className="size-3.5" /> Links externos. Preços de referência podem variar; estoque e entrega são definidos pela loja parceira.
      </p>
    </section>
  );
}
