"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function duplicateProduct(id: string) {
  if (!canAccessArea(await getCurrentUser(), "catalogo")) return "Acesso negado.";
  if (!z.uuid().safeParse(id).success) return "Produto inválido.";
  const db = await createClient();
  if (!db) return "Banco indisponível.";
  const { data: copyId, error } = await db.rpc("duplicate_admin_product", { p_source: id });
  if (error || typeof copyId !== "string") return "Não foi possível duplicar o produto.";
  revalidatePath("/admin/produtos");
  redirect("/admin/produtos/" + copyId);
}
