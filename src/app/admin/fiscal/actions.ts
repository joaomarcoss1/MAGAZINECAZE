"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { fiscalCancellationReason, fiscalKind, fiscalPayloadMatchesBuyer, focusSettings, reviewedFiscalPayload } from "@/lib/fiscal/focus";
import { createAdminClient } from "@/lib/supabase/server";

export async function queueFiscalDocument(id: string, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const user = await getCurrentUser();
  if (!canAccessArea(user, "fiscal") || !z.uuid().safeParse(id).success) return { message: "Acesso negado." };
  if (form.get("confirm") !== "on") return { message: "Confirme a revisão do documento." };
  const settings = focusSettings();
  const db = createAdminClient(user.id);
  if (!settings || !db) return { message: "Integração fiscal indisponível." };
  if (form.get("environment") !== settings.environment) return { message: "O ambiente fiscal mudou. Atualize a página." };
  const type = fiscalKind.safeParse(form.get("kind"));
  const raw = form.get("payload");
  if (!type.success || typeof raw !== "string" || Buffer.byteLength(raw) > 60 * 1024) {
    return { message: "Informe o tipo de documento e um JSON de até 60 KiB." };
  }
  let input: unknown;
  try { input = JSON.parse(raw); }
  catch { return { message: "Informe um JSON válido." }; }
  const payload = reviewedFiscalPayload(type.data, input, settings.account);
  if (!payload) return { message: "O CNPJ do emitente precisa corresponder à conta configurada." };
  if (settings.environment === "production") {
    const owner = await db.from("orders").select("customer").eq("id", id).eq("status", "paid").maybeSingle();
    if (!owner.data || !fiscalPayloadMatchesBuyer(type.data, payload, owner.data.customer?.cpf ?? "")) {
      return { message: "Confira o pedido pago e o CPF do destinatário no documento." };
    }
  }

  const result = await db.rpc("queue_fiscal_document_in", {
    p_environment: settings.environment, p_order: id, p_kind: type.data, p_payload: payload, p_user: user.id,
  });
  if (result.error || !result.data) return { message: "Confira o pagamento e a situação da nota antes de reenviar." };
  revalidatePath("/admin/fiscal");
  return { message: "Documento enviado para a fila fiscal." };
}

export async function queueFiscalCancellation(id: string, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const user = await getCurrentUser();
  if (!canAccessArea(user, "fiscal") || !z.uuid().safeParse(id).success) return { message: "Acesso negado." };
  const settings = focusSettings();
  if (!settings) return { message: "Integração fiscal indisponível." };
  if (form.get("environment") !== settings.environment) return { message: "O ambiente fiscal mudou. Atualize a página." };
  const reason = fiscalCancellationReason.safeParse(form.get("reason"));
  if (!reason.success || form.get("confirm") !== "on") return { message: "Confirme o cancelamento e informe uma justificativa de 15 a 255 caracteres." };
  const result = await createAdminClient(user.id)?.rpc("queue_fiscal_cancellation_in", {
    p_environment: settings.environment, p_document: id, p_reason: reason.data, p_user: user.id,
  });
  if (result?.error || result?.data !== true) return { message: "Confira a situação do documento antes de solicitar o cancelamento." };
  revalidatePath("/admin/fiscal");
  return { message: settings.environment === "production"
    ? "Cancelamento da NF-e enviado para a fila de produção."
    : "Cancelamento enviado para a fila de homologação." };
}
