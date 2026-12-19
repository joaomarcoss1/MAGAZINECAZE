"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { affiliateCode } from "@/lib/affiliate";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

const affiliate = z.object({ email: z.email(), code: affiliateCode, active: z.enum(["yes", "no"]) });

export async function saveAffiliate(_previous: string, form: FormData) {
  const staff = await getCurrentUser();
  if (staff?.role !== "admin") return "Acesso negado.";
  const data = affiliate.safeParse(Object.fromEntries(form));
  if (!data.success) return "Informe o e-mail da conta e um código de 3 a 32 caracteres.";
  const { email, code, active } = data.data;
  const result = await createAdminClient(staff.id)?.rpc("set_affiliate", { p_email: email.trim(), p_code: code, p_active: active === "yes" });
  if (result?.error?.code === "23505") return "Este código já pertence a outro afiliado.";
  if (!result?.data || result.error) return "Não foi possível salvar. Confira o e-mail confirmado da conta.";
  revalidatePath("/admin/afiliados");
  return "Afiliado atualizado.";
}
