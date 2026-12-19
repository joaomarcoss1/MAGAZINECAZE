import Link from "next/link";
import { markShipped, updateFulfillment } from "@/app/admin/pedidos/envio";
import type { Order } from "@/lib/orders/types";
import { labelsEnabled } from "@/lib/shipping/label-provider";

export function OrderFulfillmentActions({ order }: { order: Order }) {
  const step = order.fulfillmentStatus;
  const paid = order.status === "paid";
  const canReturn = (paid || order.status === "refunded") && step === "delivered";
  const transition = paid && step === "paid" ? { status: "separating", label: "Iniciar separação" }
    : paid && step === "shipped" ? { status: "delivered", label: "Confirmar entrega" }
    : canReturn ? { status: "returned", label: "Registrar devolução recebida" } : null;

  return (
    <>
      {transition && (
        <form action={updateFulfillment} className="mt-2">
          <input type="hidden" name="id" value={order.id} />
          <input type="hidden" name="status" value={transition.status} />
          <button type="submit" className="underline">{transition.label}</button>
        </form>
      )}
      {paid && step && labelsEnabled() && order.shippingService && ["separating", "shipped", "delivered"].includes(step) && (
        <Link href={"/admin/pedidos/" + order.id + "/etiqueta"} className="mt-2 block font-semibold underline">Etiqueta do Melhor Envio</Link>
      )}
      {paid && step === "separating" && (
        <form action={markShipped} className="mt-2 flex flex-wrap gap-2">
          <input type="hidden" name="id" value={order.id} />
          <input name="tracking" aria-label="Código de rastreio" required pattern={"[A-Za-z0-9\\-]{5,48}"} className="rounded border px-2 py-1" />
          <button type="submit" className="underline">Marcar como enviado</button>
        </form>
      )}
    </>
  );
}
