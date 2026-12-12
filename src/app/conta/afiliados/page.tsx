import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/config";
import { formatBRL, formatDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/server";
import { Field } from "@/components/ui/input";

export const metadata: Metadata = { title: "Minhas indicações", robots: { index: false } };
const pageSize = 30;

export default async function MyReferrals({ searchParams }: { searchParams: Promise<{ antes?: string }> }) {
  const user = await getCurrentUser();
  const db = createAdminClient();
  if (!user || !db) notFound();
  const cursor = Number((await searchParams).antes);
  const validCursor = Number.isSafeInteger(cursor) && cursor > 0;
  let query = db.from("affiliate_commissions").select("id,product_title,sale_at,commission_cents,voided_at")
    .eq("affiliate_user_id", user.id).order("id", { ascending: false }).limit(pageSize + 1);
  if (validCursor) query = query.lt("id", cursor);
  const [ref, commissions] = await Promise.all([
    db.from("affiliates").select("code,active").eq("user_id", user.id).maybeSingle(), query,
  ]);
  if (!ref.data) notFound();
  const href = new URL("/produtos", store.url);
  href.searchParams.set("ref", ref.data.code);
  const entries = commissions.data?.slice(0, pageSize) ?? [];

  return (
    <div className="container-page max-w-3xl space-y-6 py-10">
      <Link href="/conta" className="text-sm font-semibold underline">Minha conta</Link>
      <h1 className="text-3xl font-extrabold">Minhas indicações</h1>
      {ref.data.active && <>
        <Field label="Link de indicação" readOnly value={href.href} />
        <p className="text-sm">A indicação pode ser atribuída por até 30 dias quando o visitante aceita cookies de marketing.</p>
      </>}
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold">Comissões registradas</h2>
        {commissions.error ? <p role="alert">Não foi possível consultar as comissões.</p>
          : entries.length === 0 ? <p>Nenhuma comissão nesta página.</p>
          : <ul className="divide-y divide-areia-200 rounded-xl border border-areia-200 bg-white">
            {entries.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="font-bold">{entry.product_title}</p><p className="text-sm">{formatDate(entry.sale_at)}</p></div>
                <div className="text-right text-sm"><p className="font-bold">{formatBRL(entry.commission_cents)}</p>
                  <p>{entry.voided_at ? "Estornada" : "Registrada para conferência"}</p></div>
              </li>
            ))}
          </ul>}
        <nav aria-label="Páginas das comissões" className="flex gap-3 text-sm font-semibold underline">
          {validCursor && <Link href="/conta/afiliados">Voltar às mais recentes</Link>}
          {(commissions.data?.length ?? 0) > pageSize && <Link href={"/conta/afiliados?antes=" + entries[entries.length - 1].id}>Ver anteriores</Link>}
        </nav>
      </section>
    </div>
  );
}
