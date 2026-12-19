import "server-only";
import { z } from "zod";
import { metric } from "@vercel/functions";
import { createAdminClient } from "@/lib/supabase/server";
import { mercadoPagoProvider } from "./mercadopago";
import { syncPayment } from "./sync";

export const webhookPaymentId = /^\d{1,24}$/;

const jobSchema = z.object({ payment_id: z.string().regex(webhookPaymentId), revision: z.number().int().positive(), lease_id: z.uuid() });

export function webhookQueueEnabled() {
  return process.env.MERCADOPAGO_WEBHOOK_QUEUE_ENABLED === "1";
}

export async function enqueuePaymentWebhook(payment: string) {
  if (!process.env.CRON_SECRET) return false;
  const result = await createAdminClient()?.rpc("enqueue_payment_webhook", { p_payment: payment });
  return Boolean(result && !result.error);
}

export async function syncWebhookPayment(id: string, source: "webhook" | "queue") {
  const started = performance.now();
  let outcome: "synced" | "ignored" | "error" = "error";
  let orderId: string | null = null;
  try {
    const payment = await mercadoPagoProvider.getPayment(id);
    if (payment.id !== id) throw new Error("Identificador de pagamento divergente.");
    if (z.uuid().safeParse(payment.orderId).success) orderId = payment.orderId;
    outcome = await syncPayment(payment) ? "synced" : "ignored";
  } finally {
    const durationMs = Math.round(performance.now() - started);
    const event = { event: "payment.webhook.sync", source, outcome, durationMs, paymentId: id, orderId };
    if (outcome === "error") console.error(JSON.stringify(event));
    else console.info(JSON.stringify(event));
    metric("payment.webhook.sync_ms", durationMs, { source, outcome });
  }
}

export async function processPaymentWebhooks(db: NonNullable<ReturnType<typeof createAdminClient>>) {
  const claimed = await db.rpc("claim_payment_webhook_jobs");
  if (claimed.error || !Array.isArray(claimed.data)) return { claimed: 0, failures: 1 };
  let failures = 0;
  for (let i = 0; i < claimed.data.length; i += 4) {
    await Promise.all(claimed.data.slice(i, i + 4).map(async (entry) => {
      const job = jobSchema.safeParse(entry);
      if (!job.success) { failures++; return; }
      const { payment_id: id, revision, lease_id: lease } = job.data;
      let success = false;
      try {
        await syncWebhookPayment(id, "queue");
        success = true;
      } catch {
        failures++;
      }
      const finish = await db.rpc("finish_payment_webhook", { p_payment: id, p_revision: revision, p_lease: lease, p_ok: success });
      if (finish.error || finish.data !== true) failures++;
    }));
  }
  return { claimed: claimed.data.length, failures };
}
