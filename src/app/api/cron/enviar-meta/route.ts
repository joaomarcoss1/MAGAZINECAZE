import { metric } from "@vercel/functions";
import { z } from "zod";
import { buildMetaPurchase, metaPurchase, metaSettings, sendMetaPurchase } from "@/lib/analytics/meta";
import { cookiePolicyVersion } from "@/lib/cookie-consent";
import { validCron } from "@/lib/security/cron";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;
const batch = z.array(z.object({ order_id: z.uuid(), lease_id: z.uuid() }));

export async function GET(request: Request) {
  if (!validCron(request)) return Response.json({ error: "Acesso negado." }, { status: 401 });
  const settings = metaSettings();
  const db = settings && createAdminClient();
  if (!settings || !db) return Response.json({ error: "Meta indisponível." }, { status: 503 });
  const start = performance.now();
  const claimed = await db.rpc("claim_checkout_conversions", { p_provider: "meta" });
  const jobs = batch.safeParse(claimed.data);
  if (claimed.error || !jobs.success) return Response.json({ error: "Fila indisponível." }, { status: 503 });

  const totals = { sent: 0, discarded: 0, failed: 0, retry: 0 };
  for (const { order_id, lease_id } of jobs.data) {
    const lease = { p_order: order_id, p_lease: lease_id };
    const result = await db.rpc("start_meta_purchase", { ...lease, p_policy: cookiePolicyVersion });
    if (result.error) {
      totals.retry++;
      continue;
    }
    const data = metaPurchase.safeParse(result.data);
    const outcome = result.data === null ? "discarded" :
      data.success ? await sendMetaPurchase(buildMetaPurchase(data.data, settings), settings) : "failed";
    const done = await db.rpc("finish_checkout_conversion", { ...lease, p_provider: "meta", p_state: outcome });
    totals[done.error || done.data !== true ? "failed" : outcome]++;
  }
  const failures = totals.failed + totals.retry;
  metric("analytics.meta.batch_ms", performance.now() - start, { outcome: failures ? "error" : "ok" });
  metric("analytics.meta.purchases", totals.sent, { outcome: "sent" });
  metric("analytics.meta.purchases", failures, { outcome: "error" });
  return Response.json(totals, { status: failures ? 503 : 200 });
}
