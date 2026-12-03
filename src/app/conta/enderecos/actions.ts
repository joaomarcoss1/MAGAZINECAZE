"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { savedAddress } from "@/lib/account/addresses";
import { createClient } from "@/lib/supabase/server";

export async function manageAddress(_state: { message?: string }, form: FormData) {
  const db = await createClient();
  const auth = await db?.auth.getUser();
  if (!db || !auth?.data.user) return { message: "Entre na conta para gerenciar seus endereços." };
  const id = z.uuid().safeParse(form.get("id"));
  if (form.has("id") && !id.success) return { message: "Endereço inválido." };

  if (form.get("intent") === "remove") {
    if (!id.success) return { message: "Endereço inválido." };
    const deleted = await db.from("customer_addresses").delete().eq("id", id.data);
    if (deleted.error) return { message: "Não foi possível excluir o endereço." };
  } else {
    const parsed = savedAddress.safeParse(Object.fromEntries(form));
    if (!parsed.success) return { message: "Revise os campos do endereço." };
    const result = id.success
      ? await db.from("customer_addresses").update(parsed.data).eq("id", id.data).select("id").maybeSingle()
      : await db.from("customer_addresses").insert(parsed.data).select("id").single();
    if (result.error || !result.data) return { message: "Não foi possível salvar o endereço." };
  }

  revalidatePath("/conta/enderecos");
  return { message: form.get("intent") === "remove" ? "Endereço removido." : "Endereço salvo." };
}
