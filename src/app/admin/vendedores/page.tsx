import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { sellerStatusLabel, type SellerStatus } from "@/lib/marketplace/sellers";
import { createClient } from "@/lib/supabase/server";
import { inputClass } from "@/components/ui/input";
import { reviewSeller, reviewSellerProduct } from "./actions";

type AdminSeller = {
  id: string; slug: string; store_name: string; document_type: string; document: string; legal_name: string; contact_email: string;
  phone: string; city: string; state: string; about: string; status: SellerStatus; review_note: string | null; created_at: string;
  products_total: number; products_pending: number;
};
type PendingProduct = {
  id: string; slug: string; title: string; subtitle: string; description: string; type: string; category_slug: string;
  price_cents: number; compare_at_cents: number | null; stock: number | null; image_url: string | null; highlights: string[];
  created_at: string; seller_slug: string; seller_name: string;
};

const tabs = ["pendente", "aprovado", "suspenso", "recusado"] as const;
const maskDocument = (type: string, doc: string) => type === "cnpj"
  ? doc.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")
  : doc.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
const small = "rounded-lg px-3 py-1.5 text-sm font-semibold";

export default async function AdminSellers({ searchParams }: { searchParams: Promise<{ status?: string; pagina?: string }> }) {
  if ((await getCurrentUser())?.role !== "admin") notFound();
  const db = await createClient();
  if (!db) notFound();
  const params = await searchParams;
  const status = tabs.find((tab) => tab === params.status) ?? "pendente";
  const page = Math.min(4000, Math.max(1, Number.parseInt(params.pagina ?? "1", 10) || 1));
  const [sellers, pending] = await Promise.all([
    db.rpc("admin_sellers", { p_status: status, p_offset: (page - 1) * 25 }),
    db.rpc("admin_pending_seller_products", { p_offset: 0 }),
  ]);
  if (sellers.error || pending.error) throw new Error("Falha ao consultar os vendedores.");
  const sellerRows = (sellers.data ?? []) as AdminSeller[];
  const productRows = (pending.data ?? []) as PendingProduct[];

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-extrabold">Vendedores</h1>

      <section aria-labelledby="fila-produtos" className="space-y-3">
        <h2 id="fila-produtos" className="text-xl font-bold">Produtos aguardando revisão ({productRows.length > 20 ? "20+" : productRows.length})</h2>
        {productRows.length === 0 && <p className="text-sm text-ink-600">Nenhum produto na fila.</p>}
        {productRows.slice(0, 20).map((product) => (
          <article key={product.id} className="rounded-xl bg-white p-4 ring-1 ring-areia-200">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{product.title}</p>
                <p className="text-sm text-ink-600">{product.seller_name} · {product.type} · {product.category_slug} · {formatBRL(product.price_cents)}
                  {product.compare_at_cents ? ` (de ${formatBRL(product.compare_at_cents)})` : ""} · {formatDate(product.created_at)}</p>
              </div>
              {product.image_url && <a href={product.image_url} target="_blank" rel="noreferrer" className="text-sm underline">Ver foto</a>}
            </div>
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-brand-700">Descrição e destaques</summary>
              <p className="mt-2 whitespace-pre-line text-ink-700">{product.description}</p>
              {product.highlights.length > 0 && <ul className="mt-2 list-disc pl-5">{product.highlights.map((h) => <li key={h}>{h}</li>)}</ul>}
            </details>
            <form action={reviewSellerProduct} className="mt-3 flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={product.id} />
              <input type="hidden" name="slug" value={product.slug} />
              <input name="note" maxLength={500} placeholder="Motivo (obrigatório para recusar)" aria-label="Motivo" className={inputClass + " h-9 max-w-sm"} />
              <button name="decision" value="aprovado" className={`${small} bg-mandacaru-700 text-white`}>Aprovar</button>
              <button name="decision" value="recusado" className={`${small} bg-white text-coral-600 ring-1 ring-coral-500`}>Recusar</button>
            </form>
          </article>
        ))}
      </section>

      <section aria-labelledby="lojas" className="space-y-3">
        <h2 id="lojas" className="text-xl font-bold">Lojas</h2>
        <nav aria-label="Situação" className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <Link key={tab} href={`/admin/vendedores?status=${tab}`} aria-current={tab === status ? "page" : undefined}
              className={`${small} ring-1 ring-areia-300 aria-[current=page]:bg-brand-900 aria-[current=page]:text-white`}>{sellerStatusLabel[tab]}</Link>
          ))}
        </nav>
        {sellerRows.length === 0 && <p className="text-sm text-ink-600">Nenhuma loja nesta situação.</p>}
        {sellerRows.slice(0, 25).map((seller) => (
          <article key={seller.id} className="rounded-xl bg-white p-4 ring-1 ring-areia-200">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{seller.store_name} <span className="font-normal text-ink-600">/loja/{seller.slug}</span></p>
                <p className="text-sm text-ink-700">{seller.legal_name} · {seller.document_type.toUpperCase()} {maskDocument(seller.document_type, seller.document)}</p>
                <p className="text-sm text-ink-700">{seller.contact_email} · {seller.phone} · {seller.city}/{seller.state}</p>
                {seller.about && <p className="mt-1 text-sm text-ink-600">{seller.about}</p>}
                {seller.review_note && <p className="mt-1 text-sm text-ink-600">Nota: {seller.review_note}</p>}
              </div>
              <p className="text-sm text-ink-600">{formatDate(seller.created_at)} · {seller.products_total} produtos ({seller.products_pending} em análise)</p>
            </div>
            <form action={reviewSeller} className="mt-3 flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={seller.id} />
              <input type="hidden" name="email" value={seller.contact_email} />
              <input type="hidden" name="store" value={seller.store_name} />
              <input name="note" maxLength={500} placeholder="Motivo (obrigatório para recusar ou suspender)" aria-label="Motivo" className={inputClass + " h-9 max-w-sm"} />
              {seller.status !== "aprovado" && <button name="decision" value="aprovado" className={`${small} bg-mandacaru-700 text-white`}>Aprovar</button>}
              {seller.status === "pendente" && <button name="decision" value="recusado" className={`${small} bg-white text-coral-600 ring-1 ring-coral-500`}>Recusar</button>}
              {seller.status === "aprovado" && <button name="decision" value="suspenso" className={`${small} bg-white text-coral-600 ring-1 ring-coral-500`}>Suspender</button>}
            </form>
          </article>
        ))}
        <nav aria-label="Paginação" className="flex gap-4 text-sm">
          {page > 1 && <Link href={`/admin/vendedores?status=${status}&pagina=${page - 1}`}>Anterior</Link>}
          {sellerRows.length > 25 && <Link href={`/admin/vendedores?status=${status}&pagina=${page + 1}`}>Próxima</Link>}
        </nav>
      </section>
    </div>
  );
}
