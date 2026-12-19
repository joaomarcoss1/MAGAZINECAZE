"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { invalidateProduct } from "@/lib/catalog/invalidate";
import { pageSize } from "@/lib/catalog/pagination";

const inputs = z.object({
  ids: z.array(z.uuid()).min(1).max(pageSize),
  field: z.enum(["price", "status", "category"]),
});
const brl = z.string().trim().regex(/^\d{1,8}(?:[.,]\d{1,2})?$/).transform((value) => Math.round(Number(value.replace(",", ".")) * 100))
  .pipe(z.number().int().min(1).max(2147483647));

export async function bulkEditProducts(_previous: string, form: FormData) {
  if (!canAccessArea(await getCurrentUser(), "catalogo")) return "Acesso negado.";
  const input = inputs.safeParse({ ids: [...new Set(form.getAll("produto"))], field: form.get("alteracao") });
  if (!input.success) return "Selecione os produtos e o campo que deseja alterar.";
  const { field, ids } = input.data;
  const value = (field === "price" ? brl : z.string().trim().min(1).max(100)).safeParse(form.get(field));
  if (!value.success) return "Informe um valor válido para a alteração.";
  const db = await createClient();
  if (!db) return "Banco indisponível.";
  const result = await db.rpc("admin_bulk_edit_products", { p_ids: ids, p_field: field, p_value: String(value.data) });
  if (result.error?.code === "P0042") return "O preço base precisa ser maior que o preço promocional de todos os selecionados.";
  if (result.error?.code === "P0041") return "A seleção mudou. Confira os produtos e tente novamente.";
  if (result.error || !Array.isArray(result.data)) return "A alteração não pôde ser aplicada. Confira os valores.";
  for (const product of result.data) invalidateProduct(product.product_id, product.product_slug);
  revalidatePath("/admin/produtos");
  return result.data.length === 1 ? "1 produto atualizado." : result.data.length + " produtos atualizados.";
}
