import "server-only";
import { metric } from "@vercel/functions";
import { store } from "@/lib/config";
import { isCatalogOnly } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/server";
import { catalogImageSource } from "./image-origins";
import { merchantItem, merchantXml, type MerchantFormat, type MerchantRow } from "./merchant-format";

const feedLimit = 250;
const csvHeader = "id,title,description,availability,condition,price,link,image_link,brand,gtin\r\n";

export async function merchantFeed(format: MerchantFormat) {
  const db = isCatalogOnly(process.env) ? null : createPublicClient();
  const started = performance.now();
  const page = async (after: string | null) => {
    if (!db) return [];
    const result = await db.rpc("merchant_feed_page", after ? { p_after: after } : {});
    if (result.error || !Array.isArray(result.data)) throw new Error("Catálogo indisponível.");
    return result.data as MerchantRow[];
  };
  let rows: MerchantRow[];
  try {
    rows = await page(null);
  } catch {
    metric("catalog.merchant_feed_ms", performance.now() - started, { format, outcome: "error" });
    return new Response("Feed indisponível. Tente novamente.", { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const encoder = new TextEncoder();
  let finished = false;
  let count = 0;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const origin = merchantXml(store.url);
      controller.enqueue(encoder.encode(format === "meta" ? csvHeader
        : '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>'
           + merchantXml(store.name) + '</title><link>' + origin + '</link><description>Catálogo da loja</description>\n'));
    },
    async pull(controller) {
      try {
        if (finished) {
          if (format === "google") controller.enqueue(encoder.encode("</channel></rss>"));
          metric("catalog.merchant_feed_ms", performance.now() - started, { format, outcome: "ok" });
          metric("catalog.merchant_items", count, { format });
          controller.close();
          return;
        }
        const current = rows;
        const output = current.flatMap((row) => {
          const image = catalogImageSource(row.image_url);
          const item = image && merchantItem(row, format, store.url, image.url);
          return item ? [item] : [];
        });
        count += output.length;
        controller.enqueue(encoder.encode(output.join("")));
        finished = current.length < feedLimit;
        if (!finished) rows = await page(current[current.length - 1].id);
      } catch {
        metric("catalog.merchant_feed_ms", performance.now() - started, { format, outcome: "error" });
        controller.error(new Error("Feed interrompido."));
      }
    },
  });
  return new Response(stream, { headers: {
    "Content-Type": format === "google" ? "application/rss+xml; charset=utf-8" : "text/csv; charset=utf-8",
    "Cache-Control": "public, max-age=0, s-maxage=300",
  } });
}
