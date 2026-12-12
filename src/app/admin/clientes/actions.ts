"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function addCustomerNote(id: string, _previous: { message?: string; success?: boolean }, form: FormData) {
  if ((await getCurrentUser())?.role !== "admin") return { message: "Acesso negado." };
  const body = z.string().trim().min(1).max(1000).safeParse(form.get("note"));
  if (!z.uuid().safeParse(id).success || !body.success) return { message: "Escreva uma nota com até 1.000 caracteres." };
  const db = await createClient();
  const result = await db?.rpc("add_admin_customer_note", { p_customer: id, p_body: body.data });
  if (!result || result.error) return { message: "Não foi possível registrar a nota." };
  revalidatePath("/admin/clientes/" + id);
  return { message: "Nota registrada.", success: true };
}

export async function setCustomerCheckoutBlock(id: string, _previous: { message: string }, form: FormData) {
  if ((await getCurrentUser())?.role !== "admin") return { message: "Acesso negado." };
  const setting = form.get("blocked");
  if (!z.uuid().safeParse(id).success || (setting !== "yes" && setting !== "no")) return { message: "Solicitação inválida." };
  if (setting === "yes" && form.get("confirm") !== "on") return { message: "Confirme o bloqueio de novas compras." };
  const db = await createClient();
  const result = await db?.rpc("set_customer_checkout_block", { p_customer: id, p_blocked: setting === "yes" });
  if (!result || result.error) return { message: "Não foi possível atualizar o cadastro." };
  revalidatePath("/admin/clientes/" + id);
  return { message: result.data ? "Bloqueio registrado." : "Compras liberadas." };
}
