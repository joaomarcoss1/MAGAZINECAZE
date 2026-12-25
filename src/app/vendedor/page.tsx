import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { formatBRL, formatDate } from "@/lib/format";
import { reviewStatusLabel, sellerStatusLabel } from "@/lib/marketplace/sellers";
import { archiveSellerProduct } from "./actions";
import { requireSeller, type MyProduct } from "./seller-data";

export const metadata: Metadata = { title: "Painel do vendedor", robots: { index: false } };
export const dynamic = "force-dynamic";

const reviewTone = {
  pendente: "bg-sol-50 text-sol-800 ring-sol-200",
  aprovado: "bg-mandacaru-50 text-mandacaru-700 ring-mandacaru-200",
  recusado: "bg-coral-50 text-coral-600 ring-coral-500/40",
} as const;

export default async function SellerDashboard({ searchParams }: { searchParams: Promise<{ enviado?: string }> }) {
  const { db, seller } = await requireSeller("/vendedor");
  const sent = (await searchParams).enviado === "1";
  const { data } = seller.status === "aprovado" ? await db.rpc("seller_products_mine") : { data: [] };
  const products = ((data ?? []) as MyProduct[]).filter((p) => p.status !== "archived");

  return (
    <div className="container-page max-w-5xl space-y-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink-600">Painel do vendedor</p>
          <h1 className="font-display text-3xl font-bold text-ink-900">{seller.store_name}</h1>
          <p className="mt-1 text-sm text-ink-700">Situação da loja: <strong>{sellerStatusLabel[seller.status]}</strong></p>
        </div>
        {seller.status === "aprovado" && (
          <div className="flex gap-2">
            <Link href={`/loja/${seller.slug}`} className={buttonClass("outline", "md")}>Ver loja</Link>
            <Link href="/vendedor/produtos/novo" className={buttonClass("primary", "md")}>Novo produto</Link>
          </div>
        )}
      </div>

      {sent && <p role="status" className="rounded-lg bg-mandacaru-50 p-3 text-sm text-mandacaru-700">Produto enviado. Ele aparece na loja assim que a revisão aprovar.</p>}
      {seller.status === "pendente" && <p className="rounded-xl bg-white p-5 text-ink-700 ring-1 ring-areia-200">Recebemos seu cadastro e estamos conferindo os dados. Você recebe um e-mail quando a análise terminar.</p>}
      {seller.status === "recusado" && (
        <div className="rounded-xl bg-white p-5 ring-1 ring-areia-200">
          <p className="text-ink-700">O cadastro foi recusado{seller.review_note ? `: ${seller.review_note}` : "."}</p>
          <Link href="/vender" className="mt-2 inline-block text-sm font-semibold text-brand-700 underline">Corrigir e reenviar</Link>
        </div>
      )}
      {seller.status === "suspenso" && <p className="rounded-xl bg-coral-50 p-5 text-coral-600">A loja está suspensa{seller.review_note ? `: ${seller.review_note}` : "."} Fale com o suporte para regularizar.</p>}

      {seller.status === "aprovado" && (products.length ? (
        <ul className="divide-y divide-areia-200 rounded-xl bg-white ring-1 ring-areia-200">
          {products.map((product) => (
            <li key={product.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="font-semibold text-ink-900">{product.title}</p>
                <p className="text-sm text-ink-600">{formatBRL(product.price_cents)} · enviado em {formatDate(product.created_at)}</p>
                {product.review_status === "recusado" && product.review_note && <p className="mt-1 text-sm text-coral-600">Motivo: {product.review_note}</p>}
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${reviewTone[product.review_status]}`}>{reviewStatusLabel[product.review_status]}</span>
                {product.review_status === "aprovado" && <Link href={`/produto/${product.slug}`} className="text-sm underline">Ver</Link>}
                <Link href={`/vendedor/produtos/${product.id}`} className="text-sm font-semibold text-brand-700 underline">Editar</Link>
                <form action={archiveSellerProduct}>
                  <input type="hidden" name="id" value={product.id} />
                  <button className="text-sm text-ink-600 underline hover:text-coral-600">Arquivar</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-xl bg-white p-8 text-center ring-1 ring-areia-200">
          <p className="font-semibold text-ink-900">Nenhum produto ainda</p>
          <p className="mt-1 text-sm text-ink-600">Cadastre o primeiro produto da loja.</p>
          <Link href="/vendedor/produtos/novo" className={buttonClass("primary", "md", "mt-4")}>Novo produto</Link>
        </div>
      ))}
    </div>
  );
}
