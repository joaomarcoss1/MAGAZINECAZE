"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { getOrder } from "@/lib/orders/store";
import { invoiceKey, labelRequest, privatePrintUrl } from "@/lib/shipping/label-data";
import { configuredSender, labelApi, labelId, LabelProviderError, labelsEnabled, readLabel, remoteLabel } from "@/lib/shipping/label-provider";
import { createAdminClient } from "@/lib/supabase/server";

type State = { message?: string; print?: string };
const allowedToGenerate = new Set(["separating", "shipped", "delivered"]);

export async function manageLabel(id: string, _state: State, form: FormData): Promise<State> {
  const staff = await getCurrentUser();
  if (!labelsEnabled() || !canAccessArea(staff, "pedidos") || !labelId.safeParse(id).success) {
    return { message: "Emissão indisponível." };
  }

  const db = createAdminClient(staff.id);
  const order = await getOrder(id);
  if (!db || !order || order.status !== "paid" || !order.fulfillmentStatus || !allowedToGenerate.has(order.fulfillmentStatus)) {
    return { message: "O pedido precisa estar pago e em separação ou envio." };
  }
  const cancellation = await db.from("order_returns").select("id").eq("order_id", id).eq("kind", "cancel").maybeSingle();
  if (cancellation.error) return { message: "Não foi possível verificar as solicitações do pedido." };
  if (cancellation.data) return { message: "Há uma solicitação de cancelamento para este pedido." };
  const labels = "order_shipping_labels";
  const { data: existing, error } = await db.from(labels).select("provider_id,sandbox").eq("order_id", id).maybeSingle();
  if (error) return { message: "Não foi possível consultar o registro deste envio." };
  const expected = existing?.provider_id ? "linked" : existing ? "unconfirmed" : "new";
  if (form.get("state") !== expected) return { message: "O registro da etiqueta mudou. Atualize a página." };

  const sandbox = process.env.MELHOR_ENVIO_SANDBOX !== "0";
  const path = "/admin/pedidos/" + id + "/etiqueta";
  if ((existing?.sandbox ?? order.shippingService?.sandbox ?? sandbox) !== sandbox) {
    return { message: "A etiqueta pertence a outro ambiente do Melhor Envio." };
  }

  if (!existing) {
    if (order.fulfillmentStatus !== "separating") return { message: "Inicie a separação para preparar uma etiqueta." };
    const supplier = await db.from("supplier_order_items").select("order_item_id").eq("order_id", id).limit(1);
    if (supplier.error) return { message: "Não foi possível verificar o atendimento dos itens." };
    if (supplier.data.length) return { message: "Este pedido tem itens de fornecedor. Organize cada postagem na área de repasses." };
    const invoice = invoiceKey.safeParse(form.get("invoice"));
    const agency = z.string().regex(/^(?:[1-9]\d{0,8})?$/).safeParse(form.get("agency") ?? "");
    if (!invoice.success || !agency.success) return { message: "Informe a chave da NF-e com 44 dígitos e confira a agência." };
    let payload;
    try {
      payload = labelRequest(order, configuredSender(), invoice.data, agency.data ? Number(agency.data) : undefined);
    } catch (e) {
      return { message: e instanceof Error ? e.message : "Dados do envio inválidos." };
    }
    const reserved = await db.rpc("reserve_shipping_label", { p_order: id, p_sandbox: sandbox });
    if (reserved.error || !reserved.data) return { message: "A preparação já começou ou o pedido mudou. Atualize a página." };
    try {
      const created = remoteLabel.parse(await labelApi(sandbox, "/cart", payload));
      const saved = await db.from(labels).update({ provider_id: created.id }).eq("order_id", id).is("provider_id", null).select("order_id").single();
      if (saved.error) throw saved.error;
      revalidatePath(path);
      return { message: "Frete adicionado ao carrinho do Melhor Envio. Confira o valor e conclua a compra no provedor." };
    } catch (e) {
      if (e instanceof LabelProviderError && [400, 401, 403, 422].includes(e.status)) {
        const cleared = await db.from(labels).delete().eq("order_id", id).is("provider_id", null);
        if (!cleared.error) return { message: "O Melhor Envio recusou o envio. Confira os dados fiscais, os volumes e as permissões do token." };
      }
      revalidatePath(path);
      return { message: "Confira o carrinho no Melhor Envio. Se o envio foi criado, vincule o identificador abaixo." };
    }
  }

  if (!existing.provider_id) {
    if (form.get("release") === "on") {
      const cutoff = new Date(Date.now() - 60_000).toISOString();
      const released = await db.from(labels).delete().eq("order_id", id).is("provider_id", null)
        .lt("created_at", cutoff).select("order_id").maybeSingle();
      if (released.error || !released.data) return { message: "A preparação ainda está em andamento ou já foi confirmada." };
      revalidatePath(path);
      return { message: "Preparação liberada. Informe os dados para tentar novamente." };
    }
    const candidate = labelId.safeParse(form.get("providerId"));
    if (!candidate.success) return { message: "Informe o identificador da etiqueta no Melhor Envio." };
    try {
      const found = await readLabel(sandbox, candidate.data);
      if (found.id !== candidate.data || !found.tags?.some(({ tag }) => tag === id)) {
        return { message: "A etiqueta informada não está vinculada a este pedido no Melhor Envio." };
      }
      const updated = await db.from(labels).update({ provider_id: found.id }).eq("order_id", id).is("provider_id", null).select("order_id").single();
      if (updated.error) throw updated.error;
      revalidatePath(path);
      return { message: "Etiqueta vinculada. Confira o pagamento no Melhor Envio antes de gerar." };
    } catch {
      return { message: "Não foi possível vincular a etiqueta. Confira o identificador no Melhor Envio." };
    }
  }

  try {
    const current = await readLabel(sandbox, existing.provider_id);
    if (current.id !== existing.provider_id) return { message: "O Melhor Envio retornou outra etiqueta." };
    if (["canceled", "cancelled", "expired"].includes(current.status ?? "")) {
      return { message: "A etiqueta foi cancelada ou expirou no Melhor Envio." };
    }
    if (current.tracking && /^[A-Za-z0-9-]{5,48}$/.test(current.tracking)) {
      const saved = await db.from(labels).update({ tracking_code: current.tracking }).eq("order_id", id);
      if (saved.error) throw saved.error;
      revalidatePath(path);
    }
    const body = { orders: [current.id] };
    const ready = current.generated_at || ["generated", "posted", "delivered", "received", "undelivered"].includes(current.status ?? "");
    if (ready) {
      const result = z.object({ url: z.string() }).parse(await labelApi(sandbox, "/shipment/print", { ...body, mode: "private" }));
      const print = privatePrintUrl(result.url);
      return print ? { print, message: "Etiqueta disponível para impressão." } : { message: "O Melhor Envio retornou um endereço de impressão inválido." };
    }
    if (current.status !== "released") return { message: "Confirme a compra no carrinho do Melhor Envio e consulte novamente." };

    const now = new Date();
    const cutoff = new Date(now.getTime() - 60_000).toISOString();
    const request = await db.from(labels).update({ generation_requested_at: now.toISOString() }).eq("order_id", id)
      .or("generation_requested_at.is.null,generation_requested_at.lt." + cutoff).select("order_id").maybeSingle();
    if (request.error) throw request.error;
    if (!request.data) return { message: "Geração em andamento. Consulte novamente em instantes." };
    await labelApi(sandbox, "/shipment/generate", body);
    return { message: "Geração solicitada. Consulte novamente para abrir a impressão." };
  } catch {
    return { message: "O Melhor Envio não confirmou a operação. Consulte novamente para verificar a etiqueta." };
  }
}
