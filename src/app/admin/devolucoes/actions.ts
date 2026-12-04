"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { getOrder } from "@/lib/orders/store";
import { quotedPackages } from "@/lib/shipping/label-data";
import { labelApi, LabelProviderError, labelsEnabled, remoteLabel } from "@/lib/shipping/label-provider";
import { createAdminClient } from "@/lib/supabase/server";

export async function manageReturn(id: string, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const staff = await getCurrentUser();
  if (!canAccessArea(staff, "pedidos") || !z.uuid().safeParse(id).success) return { message: "Acesso negado." };
  const db = createAdminClient(staff.id);
  if (!db) return { message: "Banco indisponível." };
  const result = await db.from("order_returns").select("order_id,kind,status,reverse_started_at").eq("id", id).maybeSingle();
  if (result.error || !result.data) return { message: "Solicitação indisponível." };
  const orderId = result.data.order_id;
  const refresh = () => {
    revalidatePath("/admin/devolucoes");
    revalidatePath("/conta/devolucoes/" + orderId);
    revalidatePath("/pedido/" + orderId);
  };

  if (form.get("reverse") === "1") {
    if (!labelsEnabled() || result.data.kind === "cancel" || result.data.status !== "requested" || result.data.reverse_started_at) {
      return { message: "Confira a solicitação e o carrinho do Melhor Envio." };
    }
    const [order, original] = await Promise.all([
      getOrder(orderId),
      db.from("order_shipping_labels").select("provider_id,sandbox").eq("order_id", orderId).maybeSingle(),
    ]);
    const parcel = quotedPackages.length(1).safeParse(order?.shippingService?.packages);
    const sandbox = process.env.MELHOR_ENVIO_SANDBOX !== "0";
    if (order?.status !== "paid" || original.error || !original.data?.provider_id || original.data.sandbox !== sandbox || !parcel.success) {
      return { message: "Prepare a postagem no provedor para pedidos sem etiqueta original compatível ou com mais de um volume." };
    }
    const reserved = await db.from("order_returns").update({ reverse_started_at: new Date().toISOString() })
      .eq("id", id).eq("status", "requested").is("reverse_started_at", null).select("id").maybeSingle();
    if (reserved.error || !reserved.data) return { message: "A preparação já foi iniciada. Confira o registro." };
    const [volume] = parcel.data;
    try {
      const created = remoteLabel.parse(await labelApi(sandbox, "/cart/reverse", {
        service: 1, order_id: original.data.provider_id, new_sender_mail: order.customer.email,
        new_sender_phone: order.customer.phone, insurance_value: volume.insurance_value,
        package: { ...volume.dimensions, weight: volume.weight }, options: { own_hand: false, receipt: false },
      }));
      const saved = await db.from("order_returns").update({ reverse_label_id: created.id }).eq("id", id);
      if (saved.error) throw saved.error;
      refresh();
      return { message: "Postagem reversa preparada. Confira o valor no carrinho e registre o código após a geração." };
    } catch (error) {
      if (error instanceof LabelProviderError && [400, 401, 403, 422].includes(error.status)) {
        await db.from("order_returns").update({ reverse_started_at: null }).eq("id", id).is("reverse_label_id", null);
        refresh();
        return { message: "O Melhor Envio recusou a postagem. Confira o envio original e as permissões da integração." };
      }
      refresh();
      return { message: "A preparação ficou sem confirmação. Confira o carrinho do Melhor Envio antes de criar outra postagem." };
    }
  }

  const parsed = z.object({
    status: z.enum(["authorized", "received", "exchanged", "approved"]),
    code: z.string().trim().regex(/^[A-Za-z0-9-]{5,48}$/).optional(),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success || (parsed.data.status === "authorized" && !parsed.data.code)) return { message: "Confira o código de postagem." };
  const saved = await db.rpc("advance_order_return", { p_id: id, p_next: parsed.data.status, p_code: parsed.data.code ?? null });
  if (saved.error || !saved.data) return { message: "A solicitação mudou de etapa. Atualize a página." };
  refresh();
  return { message: "Solicitação atualizada." };
}
