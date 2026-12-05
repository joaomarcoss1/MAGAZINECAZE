import { metric } from "@vercel/functions";
import { z } from "zod";
import { buildGa4Purchase, ga4Purchase, ga4Settings, sendGa4Purchase } from "@/lib/analytics/ga4";
import { cookiePolicyVersion } from "@/lib/cookie-consent";
import { validCron } from "@/lib/security/cron";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const batch = z.array(z.object({ order_id: z.uuid(), lease_id: z.uuid() }));

export async function GET(request: Request) {
  if (!validCron(request)) return Response.json({ error: "Acesso negado." }, { status: 401 });
  const settings = ga4Settings();
  const db = settings && createAdminClient();
  if (!settings || !db) return Response.json({ error: "GA4 indisponível." }, { status: 503 });
  const start = performance.now();
  const claimed = await db.rpc("claim_ga4_purchases");
  const jobs = batch.safeParse(claimed.data);
  if (claimed.error || !jobs.success) return Response.json({ error: "Fila indisponível." }, { status: 503 });

  const totals = { sent: 0, discarded: 0, failed: 0, retry: 0 };
  for (const { order_id, lease_id } of jobs.data) {
    const lease = { p_order: order_id, p_lease: lease_id };
    const result = await db.rpc("ga4_purchase_payload", { ...lease, p_policy: cookiePolicyVersion });
    const data = ga4Purchase.safeParse(result.data);
    const outcome = result.error ? "retry" : result.data === null ? "discarded" :
      data.success ? await sendGa4Purchase(buildGa4Purchase(data.data, settings.pseudonymKey), settings) : "failed";
    const done = await db.rpc("finish_ga4_purchase", { ...lease, p_state: outcome });
    totals[done.error || done.data !== true ? "retry" : outcome]++;
  }
  const failures = totals.failed + totals.retry;
  metric("analytics.ga4.batch_ms", performance.now() - start, { outcome: failures ? "error" : "ok" });
  metric("analytics.ga4.purchases", totals.sent, { outcome: "sent" });
  metric("analytics.ga4.purchases", failures, { outcome: "error" });
  return Response.json(totals, { status: failures ? 503 : 200 });
}
