"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function requestOrderReturn(id: string, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const user = await getCurrentUser();
  if (!user || !z.uuid().safeParse(id).success) return { message: "Entre na sua conta para solicitar atendimento." };
  const parsed = z.object({
    kind: z.enum(["exchange", "return", "cancel"]),
    reason: z.string().trim().max(1200).optional().default(""),
  }).refine(({ kind, reason }) => kind === "cancel" || reason.length >= 5).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { message: "Escolha a opção e descreva a solicitação." };

  const db = createAdminClient();
  if (!db) return { message: "Atendimento temporariamente indisponível." };
  const result = await db.rpc("request_order_return", {
    p_order: id, p_user: user.id, p_email: user.email, p_kind: parsed.data.kind, p_reason: parsed.data.reason,
  });
  if (result.error || !result.data) return { message: "A solicitação já existe ou o pedido está fora das condições de abertura pelo site." };
  revalidatePath("/conta/devolucoes/" + id);
  return { message: "Solicitação registrada." };
}
