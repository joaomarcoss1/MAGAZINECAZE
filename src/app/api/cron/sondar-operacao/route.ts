import { metric } from "@vercel/functions";
import { operationalSnapshot } from "@/lib/operations/snapshot";
import { validCron } from "@/lib/security/cron";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  if (!validCron(request)) return Response.json({ error: "Acesso negado." }, { status: 401 });
  const db = createAdminClient();
  if (!db) return Response.json({ error: "Operação indisponível." }, { status: 503 });
  const start = performance.now();
  const result = await db.rpc("operational_status_with_fiscal_environments");
  const snapshot = operationalSnapshot.safeParse(result.data);
  const ok = !result.error && snapshot.success;
  metric("ops.snapshot_ms", performance.now() - start, { outcome: ok ? "success" : "error" });
  if (!ok) return Response.json({ error: "Não foi possível consultar a operação." }, { status: 503 });

  for (const row of snapshot.data.queues) {
    const attrs = { queue: row.name };
    metric("ops.queue.ready", row.ready, attrs);
    metric("ops.queue.oldest_seconds", row.oldest_seconds ?? 0, attrs);
    if (row.attention !== null) metric("ops.queue.attention", row.attention, attrs);
  }
  metric("ops.orders.no_published_invoice", snapshot.data.paid_without_published_invoice);
  return Response.json(snapshot.data);
}
