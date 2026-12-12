"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { fiscalFilesBucket } from "@/lib/fiscal/customer-invoices";
import { downloadAuthorizedNfe } from "@/lib/fiscal/focus-files";
import { fiscalKind, focusSettings, type FiscalKind } from "@/lib/fiscal/focus";
import { fiscalXmlMatchesBuyer } from "@/lib/fiscal/xml";
import { getOrder } from "@/lib/orders/store";
import { createAdminClient } from "@/lib/supabase/server";

export async function publishInvoice(id: string, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const admin = await getCurrentUser();
  if (!canAccessArea(admin, "fiscal") || !z.uuid().safeParse(id).success) return { message: "Acesso negado." };
  const kind = fiscalKind.safeParse(form.get("kind"));
  const number = z.string().trim().regex(/^[A-Za-z0-9-]{1,40}$/).safeParse(form.get("number"));
  const pdf = form.get("pdf");
  const xml = form.get("xml");
  if (form.get("confirm") !== "on") return { message: "Confirme que os arquivos são oficiais e pertencem ao pedido." };
  if (!kind.success || !number.success || !(pdf instanceof File) || !(xml instanceof File) ||
    !pdf.size || !xml.size || pdf.size + xml.size > 2_500_000) {
    return { message: "Informe o número e anexe os arquivos PDF e XML. Os dois juntos devem ter até 2,5 MB." };
  }
  return publishInvoiceFiles(id, admin.id, kind.data, number.data, Buffer.from(await pdf.arrayBuffer()), Buffer.from(await xml.arrayBuffer()));
}

export async function importAuthorizedNfe(id: string, documentId: string, _state: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const admin = await getCurrentUser();
  if (!canAccessArea(admin, "fiscal") || !z.tuple([z.uuid(), z.uuid()]).safeParse([id, documentId]).success) {
    return { message: "Acesso negado." };
  }
  if (form.get("confirm") !== "on") return { message: "Confirme a publicação no portal do cliente." };
  const settings = focusSettings();
  const db = createAdminClient(admin.id);
  if (settings?.environment !== "production" || !db) return { message: "Integração fiscal de produção indisponível." };
  const result = await db.from("fiscal_documents").select("provider_number").eq("id", documentId).eq("order_id", id)
    .eq("environment", "production").eq("kind", "nfe").eq("status", "authorized").is("cancel_status", null).maybeSingle();
  if (result.error || !result.data) return { message: "NF-e autorizada indisponível para este pedido." };

  const files = await downloadAuthorizedNfe(settings.token, settings.account, documentId).catch(() => null);
  if (!files || (result.data.provider_number && result.data.provider_number !== files.number)) {
    return { message: "Não foi possível conferir os arquivos oficiais. Revise a NF-e no provedor fiscal." };
  }
  return publishInvoiceFiles(id, admin.id, "nfe", files.number, files.pdf, files.xml, documentId);
}

async function publishInvoiceFiles(
  id: string, actorId: string, kind: FiscalKind, number: string, pdfBytes: Buffer, xmlBytes: Buffer, documentId?: string,
) {
  const order = await getOrder(id);
  if (!pdfBytes.subarray(0, 5).equals(Buffer.from("%PDF-")) || !order || !fiscalXmlMatchesBuyer(xmlBytes, order.customer.cpf)) {
    return { message: "Confira o formato dos arquivos e o CPF do destinatário ou tomador no XML." };
  }

  const db = createAdminClient(actorId);
  if (!db) return { message: "Banco indisponível." };
  const digest = createHash("sha256").update(String(pdfBytes.length) + ":").update(pdfBytes).update(xmlBytes).digest("hex");
  const reserved = await db.rpc("reserve_customer_invoice", {
    p_order: id, p_kind: kind, p_number: number, p_digest: digest, p_user: actorId,
  });
  if (reserved.error || !reserved.data) return { message: "Confira o pedido e se este número já tem arquivos associados." };
  const bucket = db.storage.from(fiscalFilesBucket);
  const prefix = id + "/" + digest;
  const assets = [
    { path: prefix + ".pdf", bytes: pdfBytes, contentType: "application/pdf" },
    { path: prefix + ".xml", bytes: xmlBytes, contentType: "application/xml" },
  ];
  for (const asset of assets) {
    const upload = await bucket.upload(asset.path, asset.bytes, { contentType: asset.contentType, upsert: false, cacheControl: "0" });
    if (upload.error && !(await bucket.exists(asset.path)).data) {
      return { message: "Não foi possível enviar os dois arquivos. Tente novamente com os mesmos arquivos." };
    }
  }
  const publish = { p_invoice: reserved.data, p_user: actorId };
  const result = documentId
    ? await db.rpc("publish_integrated_customer_invoice", { ...publish, p_document: documentId })
    : await db.rpc("publish_customer_invoice", publish);
  if (result.error || !result.data) return { message: "Não foi possível liberar os arquivos ao cliente." };
  revalidatePath("/admin/fiscal/" + id);
  revalidatePath("/conta/notas");
  return { message: "Nota publicada em Minha conta. O aviso foi colocado na fila de e-mail." };
}
