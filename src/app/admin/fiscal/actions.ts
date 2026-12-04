"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { fiscalCancellationReason, fiscalKind, focusSandboxSettings, reviewedFiscalPayload } from "@/lib/fiscal/focus";
import { createAdminClient } from "@/lib/supabase/server";

export async function queueFiscalDocument(id: string, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const user = await getCurrentUser();
  if (!canAccessArea(user, "fiscal") || !z.uuid().safeParse(id).success) return { message: "Acesso negado." };
  if (form.get("confirm") !== "on") return { message: "Confirme a revisão do documento de teste." };
  const settings = focusSandboxSettings();
  const db = createAdminClient(user.id);
  if (!settings || !db) return { message: "Homologação indisponível." };
  const type = fiscalKind.safeParse(form.get("kind"));
  const raw = form.get("payload");
  if (!type.success || typeof raw !== "string" || Buffer.byteLength(raw) > 60 * 1024) {
    return { message: "Informe o tipo de documento e um JSON de até 60 KiB." };
  }
  let input: unknown;
  try { input = JSON.parse(raw); }
  catch { return { message: "Informe um JSON válido." }; }
  const payload = reviewedFiscalPayload(type.data, input, settings.account);
  if (!payload) return { message: "O CNPJ do emitente precisa corresponder à conta de homologação." };

  const result = await db.rpc("queue_fiscal_document", { p_order: id, p_kind: type.data, p_payload: payload, p_user: user.id });
  if (result.error || !result.data) return { message: "Confira o pagamento e a situação da nota antes de reenviar." };
  revalidatePath("/admin/fiscal");
  return { message: "Documento enviado para a fila de homologação." };
}

export async function queueFiscalCancellation(id: string, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const user = await getCurrentUser();
  if (!canAccessArea(user, "fiscal") || !z.uuid().safeParse(id).success) return { message: "Acesso negado." };
  if (!focusSandboxSettings()) return { message: "Homologação indisponível." };
  const reason = fiscalCancellationReason.safeParse(form.get("reason"));
  if (!reason.success || form.get("confirm") !== "on") return { message: "Confirme o cancelamento e informe uma justificativa de 15 a 255 caracteres." };
  const result = await createAdminClient(user.id)?.rpc("queue_fiscal_cancellation", {
    p_document: id, p_reason: reason.data, p_user: user.id,
  });
  if (result?.error || result?.data !== true) return { message: "Confira a situação do documento antes de solicitar o cancelamento." };
  revalidatePath("/admin/fiscal");
  return { message: "Cancelamento enviado para a fila de homologação." };
}
