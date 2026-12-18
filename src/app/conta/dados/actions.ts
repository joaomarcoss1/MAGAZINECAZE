"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function requestDeletion(_state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const user = await getCurrentUser();
  if (user?.role !== "customer" || !user.email) return { message: "Acesse sua conta de cliente para solicitar a exclusão." };
  if (form.get("confirm") !== "on") return { message: "Confirme a solicitação de exclusão." };
  const db = createAdminClient();
  if (!db) return { message: "Atendimento indisponível." };
  const { error } = await db.from("privacy_requests").upsert(
    { user_id: user.id, contact_email: user.email }, { onConflict: "user_id", ignoreDuplicates: true });
  if (error) return { message: "Não foi possível registrar a solicitação." };
  revalidatePath("/conta/dados");
  return { message: "Solicitação registrada." };
}
