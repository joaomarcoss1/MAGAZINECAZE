import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/config";
import { getOrder } from "@/lib/orders/store";
import { returnKinds, returnStates, type OrderReturn } from "@/lib/order-returns";
import { createAdminClient } from "@/lib/supabase/server";
import { ReturnRequestForm } from "./form";

const localDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });

export default async function AccountReturn({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/conta");
  const order = await getOrder(id);
  const db = createAdminClient();
  if (!db || !order || (order.userId ? order.userId !== user.id : order.customer.email.toLowerCase() !== user.email.toLowerCase())) notFound();

  const [request, delivery] = await Promise.all([
    db.from("order_returns").select("id,kind,status,return_code").eq("order_id", id).maybeSingle<Pick<OrderReturn, "id" | "kind" | "status" | "return_code">>(),
    db.from("order_events").select("occurred_at").eq("order_id", id).eq("status", "delivered").order("id", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (request.error || delivery.error) throw new Error("Não foi possível consultar a solicitação.");
  const now = localDate.format(new Date());
  const withinWindow = (date: string) => now <= localDate.format(new Date(Date.parse(date) + 7 * 86_400_000));
  const eligible = order.status === "paid" && order.fulfillmentStatus === "delivered" &&
    order.items.some((item) => item.type === "fisico") && delivery.data && withinWindow(delivery.data.occurred_at);
  const cancellation = order.status === "paid" && (!order.fulfillmentStatus || ["paid", "separating"].includes(order.fulfillmentStatus)) &&
    withinWindow(order.paidAt ?? order.createdAt);

  return (
    <main className="container-page space-y-4 py-8">
      <Link href="/conta" className="underline">Voltar a Minha conta</Link>
      <h1 className="text-3xl font-extrabold">Atendimento do pedido {order.number}</h1>
      {request.data ? (
        <section className="space-y-2">
          <p>{returnKinds[request.data.kind]} · {order.status === "refunded" ? "Reembolso confirmado" : returnStates[request.data.status]}</p>
          <p className="break-all text-sm">Protocolo {request.data.id}</p>
          {request.data.status === "authorized" && request.data.return_code && <p>Código de postagem <strong>{request.data.return_code}</strong></p>}
        </section>
      ) : eligible ? <ReturnRequestForm id={id} /> : cancellation ? <ReturnRequestForm id={id} cancellation /> :
        <p>Entre em contato para atendimento deste pedido.</p>}
      <a className="underline" href={"mailto:" + store.supportEmail}>Falar com o atendimento</a>
    </main>
  );
}
