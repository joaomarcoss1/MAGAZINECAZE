"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { getOrder } from "@/lib/orders/store";
import { mercadoPagoProvider, refundMercadoPagoPayment } from "@/lib/payments/mercadopago";
import { syncPayment } from "@/lib/payments/sync";

export async function refundOrder(orderId: string, returnCaseId: string | undefined, state: { key: string; message: string }, form: FormData) {
  const staff = await getCurrentUser();
  if (!canAccessArea(staff, "fiscal") || !process.env.MERCADOPAGO_ACCESS_TOKEN) {
    return { ...state, message: "Reembolso indisponível." };
  }
  if (form.get("confirmar") !== "on") return { ...state, message: "Confirme o reembolso antes de enviar." };
  const amount = String(form.get("centavos") ?? "");
  const value = amount ? Number(amount) : undefined;
  if (!z.uuid().safeParse(state.key).success || (amount && (!/^\d+$/.test(amount) || !Number.isSafeInteger(value) || value! < 1))) {
    return { ...state, message: "Informe um valor inteiro em centavos." };
  }
  const order = await getOrder(orderId);
  if (!order || order.status !== "paid" || !order.paymentId || !/^\d+$/.test(order.paymentId)) {
    return { ...state, message: "Pedido sem pagamento elegível." };
  }
  if (returnCaseId) {
    if (amount || !z.uuid().safeParse(returnCaseId).success) {
      return { ...state, message: "Confira o valor e os itens do pedido antes de reembolsar." };
    }
    const record = await createAdminClient()?.from("order_returns").select("kind,status")
      .eq("id", returnCaseId).eq("order_id", orderId).maybeSingle();
    const approved = record?.data?.kind === "cancel" && record.data.status === "approved";
    const received = record?.data?.kind === "return" && record.data.status === "received" && order.items.every((item) => item.type === "fisico");
    if (!approved && !received) return { ...state, message: "Confirme a aprovação do cancelamento ou o recebimento da devolução antes de reembolsar." };
  }
  const refresh = () => {
    revalidatePath("/admin/pedidos");
    revalidatePath("/admin/pedidos/" + orderId);
    revalidatePath("/pedido/" + orderId);
    revalidatePath("/admin/fiscal");
    revalidatePath("/admin/fiscal/" + orderId);
    if (returnCaseId) {
      revalidatePath("/admin/devolucoes");
      revalidatePath("/conta/devolucoes/" + orderId);
    }
  };
  try {
    const before = await mercadoPagoProvider.getPayment(order.paymentId);
    if (before.orderId !== order.id || before.currency !== "BRL" || before.totalCents !== order.totalCents) {
      return { ...state, message: "O pagamento não corresponde ao pedido." };
    }
    if (before.status === "refunded") {
      await syncPayment(before);
      refresh();
      return { key: randomUUID(), message: "O pagamento já está reembolsado." };
    }
    if (before.status !== "approved" || (value !== undefined && value > order.totalCents - (before.refundedCents ?? 0))) {
      return { ...state, message: "Valor acima do saldo disponível ou pagamento inelegível." };
    }
    const key = returnCaseId ?? state.key;
    const audit = await createAdminClient()?.rpc("audit_admin_refund_request", {
      p_order: orderId, p_actor: staff.id, p_key: key,
    });
    if (audit?.error || audit?.data !== true) return { ...state, message: "Não foi possível registrar a solicitação de reembolso." };
    await refundMercadoPagoPayment(order.paymentId, value, key);
    const after = await mercadoPagoProvider.getPayment(order.paymentId);
    if (!(await syncPayment(after))) return { ...state, message: "Confira o pagamento no Mercado Pago antes de solicitar novamente." };
    refresh();
    const amount = after.refundedCents ?? 0;
    const full = after.status === "refunded" || amount === order.totalCents;
    const partial = amount > (before.refundedCents ?? 0);
    return { key: randomUUID(), message: full ? "Reembolso integral confirmado." : partial
      ? "Reembolso parcial confirmado." : "Solicitação registrada no Mercado Pago. Confira o status no provedor." };
  } catch {
    return { ...state, message: "Não foi possível confirmar a operação. Consulte o Mercado Pago antes de repetir." };
  }
}
