import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { verifyMercadoPagoSignature } from "@/lib/payments/mercadopago";
import { enqueuePaymentWebhook, syncWebhookPayment, webhookPaymentId, webhookQueueEnabled } from "@/lib/payments/webhook-jobs";
import { isMercadoPagoConfigured } from "@/lib/config";

export const dynamic = "force-dynamic";

/**
 * Notificações do Mercado Pago. Nunca confiamos no corpo: buscamos o pagamento
 * na API do Mercado Pago e só então atualizamos o pedido (de forma idempotente).
 */
export async function POST(req: Request) {
  if (!isMercadoPagoConfigured) return NextResponse.json({ ok: true });
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { type?: string; action?: string; data?: { id?: string | number } };
  const type = body.type ?? url.searchParams.get("type");
  const dataId = url.searchParams.get("data.id") ?? "";
  if (type !== "payment" || !webhookPaymentId.test(dataId)) return NextResponse.json({ ignored: true });

  const valid = verifyMercadoPagoSignature({
    xSignature: req.headers.get("x-signature"),
    xRequestId: req.headers.get("x-request-id"),
    dataId,
  });
  if (!valid) return NextResponse.json({ error: "assinatura inválida" }, { status: 401 });

  try {
    if (!webhookQueueEnabled()) {
      await syncWebhookPayment(dataId, "webhook");
      return NextResponse.json({ ok: true });
    }
    const startedAt = performance.now();
    const stored = await enqueuePaymentWebhook(dataId);
    metric("payment.webhook.enqueue_ms", performance.now() - startedAt, { outcome: stored ? "queued" : "error" });
    if (!stored) return NextResponse.json({ error: "fila indisponível" }, { status: 503 });
    return NextResponse.json({ ok: true, queued: true }, { status: 202 });
  } catch {
    console.error("[webhook mercadopago] falha ao sincronizar");
    // 500 faz o Mercado Pago reenviar a notificação depois.
    return NextResponse.json({ error: "erro" }, { status: 500 });
  }
}
