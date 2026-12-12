import { metric } from "@vercel/functions";
import { isMercadoPagoConfigured } from "@/lib/config";
import { processPaymentWebhooks } from "@/lib/payments/webhook-jobs";
import { monitoredCron } from "@/lib/operations/monitored-cron";

export const maxDuration = 60;

export const GET = monitoredCron("payments", async (db) => {
  if (!isMercadoPagoConfigured) return Response.json({ error: "Processamento de pagamentos indisponível." }, { status: 503 });
  const start = performance.now();
  const result = await processPaymentWebhooks(db);
  metric("payment.webhook.batch_size", result.claimed);
  metric("payment.webhook.batch_failures", result.failures);
  metric("payment.webhook.batch_ms", performance.now() - start);
  return Response.json(result, { status: result.failures ? 503 : 200 });
});
