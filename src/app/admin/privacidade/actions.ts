"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { removeWatermarkFiles } from "@/lib/digital/watermark-storage";

export async function approveDeletion(id: string, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const reviewer = await getCurrentUser();
  if (reviewer?.role !== "admin" || !z.uuid().safeParse(id).success) return { message: "Acesso negado." };
  if (process.env.PRIVACY_ACCOUNT_DELETION_ENABLED !== "1") return { message: "Exclusão indisponível neste ambiente." };
  if (form.get("confirm") !== "on") return { message: "Confirme a revisão de retenção e a autorização da exclusão." };
  const db = createAdminClient(reviewer.id);
  if (!db) return { message: "Banco indisponível." };

  const prep = await db.rpc("prepare_privacy_deletion", { p_request: id, p_reviewer: reviewer.id });
  if (prep.data === "open_orders") return { message: "Conclua o atendimento dos pedidos e solicitações em andamento." };
  if (prep.error || !["ready", "done"].includes(prep.data)) return { message: "Solicitação indisponível." };
  const request = await db.from("privacy_requests").select("user_id,status,order_ids_to_purge,purge_after_at").eq("id", id).single();
  if (request.error) return { message: "Não foi possível consultar o protocolo." };
  if (request.data.status === "completed") return { message: "Solicitação já concluída." };

  try {
    if (request.data.purge_after_at && Date.parse(request.data.purge_after_at) > Date.now()) {
      return { message: "Uma cópia digital ainda pode estar em geração. Retome a exclusão em até dois minutos." };
    }
    await removeWatermarkFiles(db, request.data.order_ids_to_purge);
    if (request.data.user_id) {
      const removed = await db.auth.admin.deleteUser(request.data.user_id);
      if (removed.error && removed.error.status !== 404) throw removed.error;
    }
    const result = await db.from("privacy_requests").update({
      status: "completed", contact_email: null, order_ids_to_purge: [], purge_after_at: null, completed_at: new Date().toISOString(),
    }).eq("id", id).eq("status", "processing");
    if (result.error) throw result.error;
    revalidatePath("/admin/privacidade");
    return { message: "Exclusão concluída." };
  } catch {
    revalidatePath("/admin/privacidade");
    return { message: "A exclusão ficou em processamento. Use o mesmo protocolo para concluir." };
  }
}
