"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function advanceSupplierItem(_state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const staff = await getCurrentUser();
  if (!canAccessArea(staff, "pedidos")) return { message: "Acesso negado." };
  const parsed = z.object({
    id: z.string().regex(/^[1-9]\d{0,15}$/).transform(Number).pipe(z.number().int().max(Number.MAX_SAFE_INTEGER)),
    status: z.enum(["forwarded", "shipped", "delivered"]),
    tracking: z.string().trim().regex(/^[A-Za-z0-9-]{5,48}$/).optional(),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success || (parsed.data.status === "shipped" && !parsed.data.tracking)) return { message: "Confira os dados da postagem." };
  const db = createAdminClient(staff.id);
  if (!db) return { message: "Banco indisponível." };
  const { id, status, tracking } = parsed.data;
  const result = await db.rpc("advance_supplier_item", { p_item: id, p_status: status, p_tracking: tracking ?? null });
  if (result.error || !result.data) return { message: "O item mudou de etapa ou está em repasse automático. Atualize a página." };
  revalidatePath("/admin/repasses");
  revalidatePath("/admin/pedidos");
  return { message: "Item atualizado." };
}
