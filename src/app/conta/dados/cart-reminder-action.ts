"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function saveCartReminder(_previous: string, form: FormData) {
  const user = await getCurrentUser();
  const db = createAdminClient();
  if (!user || !db) return "Entre na conta para ajustar os lembretes.";
  const enabled = form.get("cartEmail") === "on";
  if (enabled && process.env.CART_RECOVERY_EMAIL_ENABLED !== "1") return "Lembretes de carrinho indisponíveis.";
  const result = await db.rpc("set_cart_recovery_email", { p_user: user.id, p_enabled: enabled });
  if (result.error || !result.data) return "Confira se o e-mail da sua conta foi confirmado.";
  revalidatePath("/conta/dados");
  return enabled ? "Lembretes por e-mail ativados." : "Lembretes por e-mail desativados.";
}

export async function saveCartWhatsApp(_previous: string, form: FormData) {
  const user = await getCurrentUser();
  const db = createAdminClient();
  if (!user || !db) return "Entre na conta para ajustar os lembretes.";
  const enabled = form.get("cartWhatsApp") === "on";
  if (enabled && process.env.CART_RECOVERY_WHATSAPP_ENABLED !== "1") return "Lembretes por WhatsApp indisponíveis.";
  const result = await db.rpc("set_cart_recovery_whatsapp", { p_user: user.id, p_enabled: enabled });
  if (result.error || !result.data) return "É preciso ter uma compra paga com autorização de mensagens por WhatsApp.";
  revalidatePath("/conta/dados");
  return enabled ? "Lembretes por WhatsApp ativados." : "Lembretes por WhatsApp desativados.";
}
