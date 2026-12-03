import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getOrder } from "@/lib/orders/store";
import { createAdminClient } from "@/lib/supabase/server";
import { PublishInvoiceForm } from "./form";

export default async function InvoiceAdmin({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if ((await getCurrentUser())?.role !== "admin") notFound();
  const order = await getOrder(id);
  const db = createAdminClient();
  if (!order || !["paid", "refunded"].includes(order.status) || !db) notFound();
  const result = await db.from("customer_invoices").select("id,kind,number,published_at").eq("order_id", id).order("published_at");
  return (
    <div className="space-y-4">
      <Link href="/admin/pedidos" className="underline">Voltar aos pedidos</Link>
      <h1 className="text-3xl font-extrabold">Notas fiscais do pedido {order.number}</h1>
      {result.error && <p role="alert">Não foi possível consultar as notas cadastradas.</p>}
      <ul>
        {result.data?.map((invoice) => <li key={invoice.id}>{invoice.kind.toUpperCase()} {invoice.number} · {invoice.published_at ? "Publicada" : "Envio pendente"}</li>)}
      </ul>
      {order.customer.email && <PublishInvoiceForm orderId={id} />}
    </div>
  );
}
