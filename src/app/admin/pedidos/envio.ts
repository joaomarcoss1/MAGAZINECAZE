"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function markShipped(form: FormData) {
  if ((await getCurrentUser())?.role !== "admin") return;
  const id = z.guid().safeParse(form.get("id"));
  const tracking = z.string().trim().regex(/^[A-Za-z0-9-]{5,48}$/).safeParse(form.get("tracking"));
  if (!id.success || !tracking.success) throw new Error("Rastreamento inválido.");
  const db = createAdminClient();
  if (!db) return;
  const { data, error } = await db.rpc("mark_order_shipped", { p_order: id.data, p_tracking: tracking.data });
  if (error || !data) throw new Error("Não foi possível marcar o pedido como enviado.");
  revalidatePath("/admin/pedidos");
  revalidatePath(`/pedido/${id.data}`);
}
