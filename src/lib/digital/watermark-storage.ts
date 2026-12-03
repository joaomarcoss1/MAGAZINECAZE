import "server-only";
import { createHash } from "node:crypto";
import type { Order } from "@/lib/orders/types";
import type { createAdminClient } from "@/lib/supabase/server";
import { watermarkPdf } from "./pdf-watermark";

const pdfBucket = "digital-watermarked";
const maxPdfBytes = 20 * 1024 * 1024;
type DB = NonNullable<ReturnType<typeof createAdminClient>>;

export async function prepareWatermark(db: DB, order: Order, productId: string, path: string, downloadName: string, ttl: number) {
  const original = db.storage.from("digital");
  const cache = db.storage.from(pdfBucket);
  const source = await original.info(path);
  if (source.error || !source.data?.size || source.data.size > maxPdfBytes) throw new Error("PDF indisponível.");
  const fingerprint = source.data.version || source.data.etag || source.data.lastModified;
  if (!fingerprint) throw new Error("Versão do PDF indisponível.");
  const digest = createHash("sha256").update(JSON.stringify(["pdf-v1", path, fingerprint])).digest("hex").slice(0, 32);
  const cachePath = order.id + "/" + productId + "-" + digest + ".pdf";
  let signed = await cache.createSignedUrl(cachePath, ttl, { download: downloadName });
  if (!signed.data) {
    const hold = await db.rpc("hold_watermark_generation", { p_order: order.id, p_email: order.customer.email });
    if (hold.error || !hold.data) throw new Error("Pedido indisponível.");
    const file = await original.download(path);
    if (file.error || !file.data || file.data.size > maxPdfBytes) throw new Error("PDF indisponível.");
    const bytes = await watermarkPdf(new Uint8Array(await file.data.arrayBuffer()), order.customer);
    await cache.upload(cachePath, bytes, { contentType: "application/pdf", cacheControl: "0", upsert: false });
    signed = await cache.createSignedUrl(cachePath, ttl, { download: downloadName });
  }
  if (!signed.data) throw new Error("Entrega indisponível.");
  return signed.data.signedUrl;
}

export async function removeWatermarkFiles(db: DB, orderIds: string[]) {
  const cache = db.storage.from(pdfBucket);
  for (const orderId of orderIds) {
    for (;;) {
      const files = await cache.list(orderId, { limit: 100 });
      if (files.error) throw files.error;
      const paths = files.data.filter((item) => item.id).map((item) => orderId + "/" + item.name);
      if (paths.length === 0) break;
      const result = await cache.remove(paths);
      if (result.error || !result.data?.length) throw result.error ?? new Error("Não foi possível remover as cópias digitais.");
    }
  }
}
