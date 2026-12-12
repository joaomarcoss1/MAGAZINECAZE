import type { Metadata } from "next";
import { Lock } from "lucide-react";
import Link from "next/link";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { isCatalogOnly } from "@/lib/env";

export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false } };

export default function CheckoutPage() {
  const catalogOnly = isCatalogOnly(process.env);
  return (
    <div className="container-page py-8">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Finalizar compra</h1>
        {!catalogOnly && <span className="flex items-center gap-1.5 rounded-full bg-mandacaru-50 px-3 py-1.5 text-xs font-semibold text-mandacaru-700">
          <Lock className="size-3.5" /> Ambiente seguro
        </span>}
      </div>
      {catalogOnly ? (
        <section className="max-w-2xl rounded-2xl border border-areia-200 bg-white p-6 sm:p-8">
          <h2 className="text-xl font-bold">Compras temporariamente pausadas</h2>
          <p className="mt-2 text-ink-700">O catálogo continua disponível para consulta.</p>
          <Link className="mt-5 inline-block font-semibold text-brand-700 underline" href="/">Voltar à vitrine</Link>
        </section>
      ) : <CheckoutForm />}
    </div>
  );
}
