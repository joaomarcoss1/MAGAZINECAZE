"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function resendOrderAccess(orderId: string, state: { key: string; message: string }, form: FormData) {
  const staff = await getCurrentUser();
  if (!canAccessArea(staff, "pedidos")) return { ...state, message: "Acesso negado." };
  if (form.get("confirmar") !== "on" || !z.uuid().safeParse(orderId).success || !z.uuid().safeParse(state.key).success) {
    return { ...state, message: "Confirme o reenvio para continuar." };
  }
  const result = await createAdminClient(staff.id)?.rpc("queue_order_access_resend", { p_order: orderId, p_actor: staff.id, p_key: state.key });
  if (result?.error || !result?.data) return { ...state, message: "Não foi possível agendar o reenvio." };
  if (result.data === "recent") return { ...state, message: "Já há um reenvio recente ou em processamento." };
  if (result.data !== "queued") return { ...state, message: "O pedido precisa estar pago e ter acesso digital vigente." };
  revalidatePath("/admin/pedidos/" + orderId);
  return { key: randomUUID(), message: "Reenvio agendado para o e-mail do pedido." };
}
