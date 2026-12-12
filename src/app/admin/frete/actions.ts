"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { freeShippingRule } from "@/lib/shipping/free-shipping";
import { createAdminClient } from "@/lib/supabase/server";

type RuleState = { message?: string; saved?: boolean };

export async function saveFreeShippingRule(_state: RuleState, form: FormData): Promise<RuleState> {
  const staff = await getCurrentUser();
  if (staff?.role !== "admin") return { message: "Acesso negado." };
  const rule = freeShippingRule.safeParse(Object.fromEntries(form));
  const id = z.uuid().nullable().safeParse(form.get("id"));
  if (!rule.success || !id.success) return { message: "Confira o nome, a ordem dos CEPs e o valor mínimo em reais." };

  const db = createAdminClient(staff.id);
  if (!db) return { message: "Banco indisponível." };
  const row = { ...rule.data, enabled: form.get("enabled") === "on" };
  const result = id.data
    ? await db.from("free_shipping_rules").update(row).eq("id", id.data).select("id").single()
    : await db.from("free_shipping_rules").insert(row).select("id").single();
  if (result.error) return { message: "Não foi possível salvar a regra. Tente novamente." };
  revalidatePath("/admin/frete");
  return { message: "Regra salva.", saved: true };
}
