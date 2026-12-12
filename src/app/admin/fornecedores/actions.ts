"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { productSupplierSchema, supplierSchema } from "@/lib/suppliers";
import { createAdminClient } from "@/lib/supabase/server";

type SaveState = { message?: string; saved?: boolean };

export async function saveSupplier(_state: SaveState, form: FormData): Promise<SaveState> {
  const staff = await getCurrentUser();
  if (staff?.role !== "admin") return { message: "Acesso negado." };
  const id = z.uuid().nullable().safeParse(form.get("id"));
  const parsed = supplierSchema.safeParse(Object.fromEntries(form));
  if (!id.success || !parsed.success) return { message: "Confira o nome, o canal e o e-mail de pedidos." };
  const db = createAdminClient(staff.id);
  if (!db) return { message: "Banco indisponível." };

  const row = { ...parsed.data, active: form.get("active") === "on" };
  const result = id.data
    ? await db.from("suppliers").update(row).eq("id", id.data).select("id").single()
    : await db.from("suppliers").insert(row).select("id").single();
  if (result.error?.code === "23505") return { message: "Já existe um fornecedor com esse nome." };
  if (result.error) return { message: "Não foi possível salvar o fornecedor." };
  revalidatePath("/admin/fornecedores");
  return { saved: true, message: "Fornecedor salvo." };
}

export async function saveProductSupplier(productId: string, _state: SaveState, form: FormData): Promise<SaveState> {
  const staff = await getCurrentUser();
  if (staff?.role !== "admin") return { message: "Acesso negado." };
  if (!z.uuid().safeParse(productId).success) return { message: "Produto inválido." };
  const db = createAdminClient(staff.id);
  if (!db) return { message: "Banco indisponível." };

  const path = "/admin/produtos/" + productId;
  if (form.get("remove") === "1") {
    const removed = await db.from("product_suppliers").delete().eq("product_id", productId);
    if (removed.error) return { message: "Não foi possível retirar o vínculo." };
    revalidatePath(path);
    return { saved: true, message: "Vínculo retirado." };
  }

  const parsed = productSupplierSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { message: "Confira o fornecedor, o SKU, o custo, o prazo e a margem." };
  const supplier = await db.from("suppliers").select("active").eq("id", parsed.data.supplier_id).maybeSingle();
  if (supplier.error || !supplier.data?.active) return { message: "Escolha um fornecedor ativo." };
  const result = await db.from("product_suppliers").upsert({ product_id: productId, ...parsed.data });
  if (result.error?.code === "23503") return { message: "O vínculo exige um produto físico cadastrado." };
  if (result.error) return { message: "Não foi possível salvar o vínculo." };
  revalidatePath(path);
  return { saved: true, message: "Vínculo salvo." };
}
