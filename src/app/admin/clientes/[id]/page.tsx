import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { orderStatusLabel, type Order } from "@/lib/orders/types";
import { createClient } from "@/lib/supabase/server";
import { AdminCustomerPagination, customerPage, customerPageSize } from "../pagination";
import { CustomerNoteForm } from "../note-form";
import { CustomerBlockForm } from "../block-form";

export default async function AdminCustomerDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ pagina?: string }>;
}) {
  if ((await getCurrentUser())?.role !== "admin") notFound();
  const { id } = await params;
  const db = await createClient();
  if (!db || !z.uuid().safeParse(id).success) notFound();
  const page = customerPage((await searchParams).pagina);
  const [record, history, notes, block] = await Promise.all([
    db.rpc("admin_customer_directory", { p_offset: 0, p_customer: id }),
    db.rpc("admin_customer_orders", { p_customer: id, p_offset: (page - 1) * customerPageSize }),
    db.from("customer_admin_notes").select("id,author_id,body,created_at").eq("customer_id", id)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50),
    db.from("customer_checkout_blocks").select("blocked_at").eq("customer_id", id).maybeSingle(),
  ]);
  if (record.error || history.error || notes.error || block.error) throw new Error("Falha ao consultar o cadastro.");
  const customer = record.data[0] as { full_name: string | null; email: string | null; created_at: string } | undefined;
  if (!customer) notFound();
  const orders = history.data.slice(0, customerPageSize) as {
    id: string; number: string; status: Order["status"]; total_cents: number; created_at: string;
  }[];
  const actorIds = [...new Set(notes.data.map((item) => item.author_id))];
  const authors = actorIds.length ? await db.from("profiles").select("id,full_name").in("id", actorIds) : null;
  const names = new Map(authors?.data?.map((profile) => [profile.id, profile.full_name]));

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link href="/admin/clientes" className="text-sm font-semibold underline">Voltar aos clientes</Link>
        <h1 className="text-3xl font-extrabold">{customer.full_name || "Cadastro sem nome"}</h1>
        <p className="break-all text-sm">{customer.email}</p>
        <p className="text-sm text-ink-600">Cadastro em {formatDate(customer.created_at)}</p>
      </header>
      <CustomerBlockForm id={id} blockedAt={block.data?.blocked_at ?? null} />
      <section className="space-y-2">
        <h2 className="text-xl font-extrabold">Histórico de pedidos</h2>
        {orders.length ? (
          <ul className="divide-y divide-areia-200 rounded-xl border border-areia-200 bg-white">
            {orders.map((order) => (
              <li key={order.id}>
                <Link href={"/admin/pedidos/" + order.id} className="flex flex-wrap justify-between gap-2 p-4 hover:bg-areia-50">
                  <span className="font-semibold">{order.number}</span>
                  <span>{orderStatusLabel[order.status]} · {formatBRL(order.total_cents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p>Nenhum pedido nesta página.</p>}
        <AdminCustomerPagination href={"/admin/clientes/" + id} page={page} next={history.data.length > customerPageSize} />
      </section>
      <section className="space-y-3 rounded-xl border border-areia-200 bg-white p-4">
        <h2 className="text-xl font-extrabold">Notas internas</h2>
        <CustomerNoteForm id={id} />
        {notes.data.length === 50 && <p className="text-sm text-ink-600">Exibindo as 50 notas mais recentes.</p>}
        <ol className="divide-y divide-areia-200">
          {notes.data.map((note) => (
            <li key={note.id} className="space-y-1 py-3">
              <p className="whitespace-pre-wrap break-words">{note.body}</p>
              <p className="break-all text-sm text-ink-600">{names.get(note.author_id) || note.author_id} · {formatDate(note.created_at)}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
