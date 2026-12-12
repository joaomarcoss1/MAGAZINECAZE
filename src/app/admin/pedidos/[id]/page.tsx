import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { getOrder, getOrderEvents } from "@/lib/orders/store";
import { fulfillmentLabels, orderEventLabels, orderStatusLabel } from "@/lib/orders/types";
import { createAdminClient } from "@/lib/supabase/server";
import { OrderFulfillmentActions } from "@/components/admin/order-fulfillment-actions";
import { ResendAccessForm } from "@/components/admin/resend-access-form";
import { RefundForm } from "@/components/admin/refund-form";

export default async function AdminOrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!canAccessArea(user, "pedidos")) notFound();
  const admin = user.role === "admin";
  const { id } = await params;
  const order = await getOrder(id);
  const db = createAdminClient();
  if (!order || !db) notFound();
  const [fulfillment, refund, resends] = await Promise.all([
    getOrderEvents(order.id),
    db.from("order_notifications").select("created_at").eq("order_id", order.id).eq("event", "refunded").maybeSingle(),
    db.from("order_notifications").select("id,created_at,sent_at").eq("order_id", order.id)
      .like("event", "resend_access_%").order("created_at", { ascending: false }).limit(20),
  ]);
  const timeline = [{ key: "created", label: "Pedido criado", at: order.createdAt }];
  if (order.paidAt) timeline.push({ key: "paid", label: "Pagamento aprovado", at: order.paidAt });
  for (const entry of fulfillment) {
    if (entry.status !== "paid" || !order.paidAt) {
      timeline.push({ key: "delivery-" + entry.id, label: orderEventLabels[entry.status], at: entry.occurred_at });
    }
  }
  if (refund.data) timeline.push({ key: "refunded", label: "Reembolso integral registrado", at: refund.data.created_at });
  for (const resend of resends.data ?? []) {
    timeline.push({ key: "resend-" + resend.id, label: "Reenvio de acesso solicitado", at: resend.created_at });
    if (resend.sent_at) timeline.push({ key: "resend-sent-" + resend.id, label: "Reenvio processado", at: resend.sent_at });
  }
  timeline.sort((first, second) => Date.parse(first.at) - Date.parse(second.at));
  const address = order.shippingAddress;
  const paidOrRefunded = order.status === "paid" || order.status === "refunded";

  return (
    <div className="space-y-5">
      <Link href="/admin/pedidos" className="text-sm font-semibold underline">Voltar aos pedidos</Link>
      <div>
        <h1 className="text-3xl font-extrabold">Pedido {order.number}</h1>
        <p className="mt-1 text-sm">{orderStatusLabel[order.status]} · {order.paymentMethod === "pix" ? "Pix" : "Cartão"}</p>
        {admin && <Link href={"/pedido/" + order.id} className="mt-2 inline-block text-sm font-semibold underline">Ver página do cliente</Link>}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="space-y-2 rounded-xl border border-areia-200 bg-white p-5">
          <h2 className="text-lg font-bold">Cliente</h2>
          <p>{order.customer.name}</p>
          <p className="break-all text-sm">{order.customer.email}</p>
          {order.customer.phone && <p className="text-sm">{order.customer.phone}</p>}
          {address && <>
            <h3 className="pt-2 font-semibold">Endereço de entrega</h3>
            <p className="text-sm">{address.street}, {address.number}{address.complement && " · " + address.complement}</p>
            <p className="text-sm">{address.district} · {address.city}/{address.state} · {address.cep}</p>
          </>}
        </section>

        <section className="space-y-2 rounded-xl border border-areia-200 bg-white p-5">
          <h2 className="text-lg font-bold">Operações</h2>
          {admin && order.status === "paid" && Boolean(order.refundedCents) && (
            <p className="text-sm">Reembolso parcial registrado <strong>{formatBRL(order.refundedCents ?? 0)}</strong></p>
          )}
          {order.fulfillmentStatus && <p>{fulfillmentLabels[order.fulfillmentStatus]}</p>}
          {order.shippingService && <p className="text-sm">{order.shippingService.carrier} · {order.shippingService.name}</p>}
          {order.trackingCode && <p className="text-sm">Rastreio <strong>{order.trackingCode}</strong></p>}
          <OrderFulfillmentActions order={order} />
          {admin && paidOrRefunded && <Link href={"/admin/fiscal/" + order.id} className="inline-block font-semibold underline">Notas fiscais do pedido</Link>}
          {order.status === "paid" && order.items.some((item) => item.type !== "fisico") && (
            <ResendAccessForm orderId={order.id} requestKey={randomUUID()} />
          )}
          {admin && order.status === "paid" && order.paymentId && /^\d+$/.test(order.paymentId) && <RefundForm orderId={order.id} requestKey={randomUUID()} />}
        </section>
      </div>

      <section className="space-y-3 rounded-xl border border-areia-200 bg-white p-5">
        <h2 className="text-lg font-bold">Itens do pedido</h2>
        <ul className="divide-y divide-areia-200">
          {order.items.map((item) => (
            <li key={item.variantId ?? item.productId} className="flex flex-wrap justify-between gap-3 py-2 text-sm">
              <span>{item.quantity} × {item.title}{item.variantSku && " · " + item.variantSku}</span>
              <span>{formatBRL(item.quantity * item.unitPriceCents)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-2 border-t border-areia-200 pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatBRL(order.subtotalCents)}</dd></div>
          <div className="flex justify-between"><dt>Descontos</dt><dd>{formatBRL(order.discountCents)}</dd></div>
          <div className="flex justify-between"><dt>Frete</dt><dd>{formatBRL(order.shippingCents)}</dd></div>
          <div className="flex justify-between font-bold"><dt>Total</dt><dd>{formatBRL(order.totalCents)}</dd></div>
        </dl>
      </section>

      <section className="space-y-3 rounded-xl border border-areia-200 bg-white p-5">
        <h2 className="text-lg font-bold">Linha do tempo</h2>
        {(refund.error || resends.error) && <p role="alert">Alguns eventos não puderam ser consultados.</p>}
        <ol className="space-y-2 text-sm">
          {timeline.map((entry) => <li key={entry.key}>{entry.label} · <time dateTime={entry.at}>{formatDate(entry.at)}</time></li>)}
        </ol>
      </section>
    </div>
  );
}
