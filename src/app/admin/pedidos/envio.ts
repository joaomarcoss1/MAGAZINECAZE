"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function markShipped(form: FormData) {
  const staff = await getCurrentUser();
  if (!canAccessArea(staff, "pedidos")) return;
  const id = z.guid().safeParse(form.get("id"));
  const tracking = z.string().trim().regex(/^[A-Za-z0-9-]{5,48}$/).safeParse(form.get("tracking"));
  if (!id.success || !tracking.success) throw new Error("Rastreamento inválido.");
  const db = createAdminClient(staff.id);
  if (!db) return;
  const { data, error } = await db.rpc("mark_order_shipped", { p_order: id.data, p_tracking: tracking.data });
  if (error || !data) throw new Error("Não foi possível marcar o pedido como enviado. Confira o pagamento e os itens de fornecedor ainda sem postagem.");
  revalidatePath("/admin/pedidos");
  revalidatePath(`/pedido/${id.data}`);
  revalidatePath(`/admin/pedidos/${id.data}`);
}
export async function updateFulfillment(form: FormData) {
  const staff = await getCurrentUser();
  if (!canAccessArea(staff, "pedidos")) return;
  const parsed = z.object({ id: z.guid(), status: z.enum(["separating", "delivered", "returned"]) })
    .safeParse({ id: form.get("id"), status: form.get("status") });
  if (!parsed.success) throw new Error("Etapa inválida.");
  const db = createAdminClient(staff.id);
  if (!db) return;
  const { id, status } = parsed.data;
  const { data, error } = await db.rpc("advance_order_fulfillment", { p_order: id, p_status: status });
  if (error || !data) throw new Error("O pedido mudou ou a etapa não é permitida.");
  revalidatePath("/admin/pedidos");
  revalidatePath(`/pedido/${id}`);
  revalidatePath(`/admin/pedidos/${id}`);
}
