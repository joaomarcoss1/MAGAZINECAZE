import Link from "next/link";
import { notFound } from "next/navigation";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { getOrder } from "@/lib/orders/store";
import { labelHost, labelId, labelsEnabled } from "@/lib/shipping/label-provider";
import { createAdminClient } from "@/lib/supabase/server";
import { LabelForm } from "./form";

export default async function OrderLabelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!labelsEnabled() || !labelId.safeParse(id).success || !canAccessArea(await getCurrentUser(), "pedidos")) notFound();
  const db = createAdminClient();
  const order = await getOrder(id);
  if (!db || !order?.shippingService || !order.shippingAddress) notFound();
  const { data: label, error } = await db.from("order_shipping_labels").select("provider_id,sandbox,tracking_code").eq("order_id", id).maybeSingle();
  if (error) throw new Error("Não foi possível consultar a etiqueta.");
  const sandbox = label?.sandbox ?? order.shippingService.sandbox ?? (process.env.MELHOR_ENVIO_SANDBOX !== "0");
  const canManage = order.status === "paid" && (order.fulfillmentStatus === "separating" ||
    Boolean(label && (order.fulfillmentStatus === "shipped" || order.fulfillmentStatus === "delivered")));

  return (
    <div className="space-y-4">
      <Link href="/admin/pedidos" className="underline">Voltar aos pedidos</Link>
      <h1 className="text-3xl font-extrabold">Etiqueta do pedido {order.number}</h1>
      <p>{order.shippingService.carrier} · {order.shippingService.name}{sandbox ? " · Sandbox" : ""}</p>
      {label?.provider_id && <p className="break-all text-sm">Identificador no Melhor Envio {label.provider_id}</p>}
      {label?.tracking_code && <p className="text-sm">Rastreio {label.tracking_code}</p>}
      <p className="text-sm">Após preparar o envio, confira o preço e pague no carrinho do provedor. A impressão privada exige login no Melhor Envio.</p>
      <a href={labelHost(sandbox)} target="_blank" rel="noreferrer" className="inline-block font-semibold underline">Abrir Melhor Envio</a>
      {canManage ? <LabelForm id={id} state={label?.provider_id ? "linked" : label ? "unconfirmed" : "new"} />
        : <p className="text-sm">Inicie a separação do pedido pago para preparar a etiqueta.</p>}
    </div>
  );
}
