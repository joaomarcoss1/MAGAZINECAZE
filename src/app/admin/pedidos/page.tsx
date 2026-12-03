import { randomUUID } from "node:crypto";
import { RefundForm } from "@/components/admin/refund-form";
import { getCurrentUser } from "@/lib/auth";
import { markShipped, updateFulfillment } from "./envio";
import { listOrders } from "@/lib/orders/store";
import { fulfillmentLabels, orderStatusLabel } from "@/lib/orders/types";
import { formatBRL, formatDate } from "@/lib/format";
import Link from "next/link";
import { labelsEnabled } from "@/lib/shipping/label-provider";

export default async function AdminOrders() {
  const admin = (await getCurrentUser())?.role === "admin";
  const orders = await listOrders({ limit: 200 });
  return (
    <div>
      <h1 className="mb-3 text-3xl font-extrabold">Pedidos</h1>
      {admin && <nav aria-label="Atendimento de pedidos" className="mb-4 flex flex-wrap gap-4 text-sm font-semibold underline">
        <Link href="/admin/repasses">Repasses de dropshipping</Link>
        <Link href="/admin/devolucoes">Trocas e devoluções</Link>
      </nav>}
      <div className="overflow-x-auto rounded-2xl border border-areia-200 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-areia-100 text-left text-xs uppercase tracking-wide text-ink-500">
            <tr>
              <th className="px-4 py-3">Pedido</th>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Pagamento</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-areia-200">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-areia-50">
                <td className="px-4 py-3">
                  <Link href={`/pedido/${o.id}`} className="font-semibold text-brand-700 hover:underline">{o.number}</Link>
                  <p className="text-xs text-ink-400">{formatDate(o.createdAt)}</p>
                  {admin && ["paid", "refunded"].includes(o.status) && <Link href={`/admin/fiscal/${o.id}`} className="text-xs font-semibold underline">Notas fiscais</Link>}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{o.customer.name}</p>
                  <p className="text-xs text-ink-400">{o.customer.email}</p>
                </td>
                <td className="px-4 py-3 uppercase text-ink-500">{o.paymentMethod === "pix" ? "Pix" : "Cartão"}</td>
                <td className="px-4 py-3">{orderStatusLabel[o.status]}
                  {o.fulfillmentStatus && <p className="font-medium">{fulfillmentLabels[o.fulfillmentStatus]}{o.trackingCode ? " · " + o.trackingCode : ""}</p>}
                  {admin && ((o.status === "paid" && (o.fulfillmentStatus === "paid" || o.fulfillmentStatus === "shipped")) ||
                    (["paid", "refunded"].includes(o.status) && o.fulfillmentStatus === "delivered")) && (
                    <form action={updateFulfillment} className="mt-2">
                      <input type="hidden" name="id" value={o.id} />
                      <input type="hidden" name="status" value={o.fulfillmentStatus === "paid" ? "separating" : o.fulfillmentStatus === "shipped" ? "delivered" : "returned"} />
                      <button type="submit" className="underline">{o.fulfillmentStatus === "paid" ? "Iniciar separação" : o.fulfillmentStatus === "shipped" ? "Confirmar entrega" : "Registrar devolução recebida"}</button>
                    </form>
                  )}
                  {admin && labelsEnabled() && o.shippingService && o.status === "paid" && o.fulfillmentStatus &&
                    ["separating", "shipped", "delivered"].includes(o.fulfillmentStatus) && (
                    <Link href={`/admin/pedidos/${o.id}/etiqueta`} className="mt-2 block font-semibold underline">Etiqueta do Melhor Envio</Link>
                  )}
                  {admin && o.status === "paid" && o.fulfillmentStatus === "separating" && (
                    <form action={markShipped} className="mt-2 flex flex-wrap gap-2">
                      <input type="hidden" name="id" value={o.id} />
                      <input name="tracking" aria-label="Código de rastreio" required pattern="[A-Za-z0-9\\-]{5,48}" className="rounded border px-2 py-1" />
                      <button type="submit" className="underline">Marcar como enviado</button>
                    </form>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-semibold">{formatBRL(o.totalCents)}
                  {admin && o.status === "paid" && o.paymentId && /^\d+$/.test(o.paymentId) && <RefundForm orderId={o.id} requestKey={randomUUID()} />}
                </td>
              </tr>
            ))}
            {!orders.length && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-ink-400">Nenhum pedido ainda.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
