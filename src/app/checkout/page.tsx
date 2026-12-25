import type { Metadata } from "next";
import { Lock } from "lucide-react";
import Link from "next/link";
import { LaunchNotify } from "@/components/cart/launch-notify";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { isCatalogOnly, isEditorialOnly } from "@/lib/env";

export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false } };

export default function CheckoutPage() {
  const catalogOnly = isCatalogOnly(process.env);
  // Na vitrine editorial não há carrinho nem conta de compra: só o aviso de abertura.
  const editorialOnly = isEditorialOnly(process.env);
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
          <h2 className="text-xl font-bold">Pagamentos em ativação</h2>
          {editorialOnly ? (
            <p className="mt-2 text-ink-700">Estamos concluindo a habilitação dos meios de pagamento. Deixe seu e-mail para saber quando as compras abrirem.</p>
          ) : <>
          <p className="mt-2 text-ink-700">
            Estamos concluindo a habilitação dos meios de pagamento. O catálogo, a busca, os favoritos e o carrinho já funcionam.
          </p>
          <p className="mt-2 text-ink-700">
            Entre na sua conta para guardar o carrinho: assim que as compras abrirem, você finaliza de onde parou.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link className="rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800" href="/entrar?next=/carrinho">Entrar e salvar carrinho</Link>
            <Link className="rounded-xl border border-areia-300 px-4 py-2.5 text-sm font-semibold text-ink-900 hover:bg-areia-100" href="/carrinho">Ver carrinho</Link>
          </div>
          </>}
          <LaunchNotify source="checkout" className="mt-6 border-t border-areia-200 pt-5" />
        </section>
      ) : <CheckoutForm />}
    </div>
  );
}
