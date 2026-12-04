import { metric } from "@vercel/functions";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { catalogTag, productSlugTag } from "@/lib/catalog/cache-tags";
import { validCron } from "@/lib/security/cron";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 30;

const batch = z.object({ processed: z.number().int().nonnegative(), slugs: z.array(z.string()) });

export async function GET(request: Request) {
  if (!validCron(request)) return Response.json({ error: "Acesso negado." }, { status: 401 });
  const db = createAdminClient();
  if (!db) return Response.json({ error: "Catálogo indisponível." }, { status: 503 });
  const started = performance.now();
  const result = await db.rpc("process_catalog_import_job").single();
  const parsed = batch.safeParse(result.data);
  const ok = !result.error && parsed.success;
  metric("catalog.import.batch_ms", performance.now() - started, { outcome: ok ? "success" : "error" });
  if (!ok) return Response.json({ error: "Não foi possível processar a importação." }, { status: 503 });

  const { processed, slugs } = parsed.data;
  if (slugs.length) {
    revalidateTag(catalogTag, { expire: 0 });
    for (const slug of slugs) revalidateTag(productSlugTag(slug), { expire: 0 });
  }
  metric("catalog.import.rows_processed", processed);
  return Response.json({ processed, updated: slugs.length });
}
