import { createAdminClient } from "@/lib/supabase/server";
import { getOrder } from "@/lib/orders/store";
import { store } from "@/lib/config";
import { renderOrderEmail } from "@/lib/notifications/order-email";
import { sendOrderWhatsApp, whatsappSettings } from "@/lib/notifications/whatsapp";
import { validCron } from "@/lib/security/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!validCron(request)) return Response.json({ error: "Acesso negado." }, { status: 401 });
  const db = createAdminClient();
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_EMAIL_FROM;
  const whatsapp = whatsappSettings();
  const emailEnabled = Boolean(apiKey && from);
  if (!db || (!emailEnabled && !whatsapp.success) || !process.env.MERCADOPAGO_ACCESS_TOKEN) {
    return Response.json({ error: "Configuração incompleta." }, { status: 503 });
  }
  const { data, error } = await db.rpc("claim_order_notifications", { p_email: emailEnabled, p_whatsapp: whatsapp.success });
  if (error || !Array.isArray(data)) return Response.json({ error: "Fila indisponível." }, { status: 503 });
  let failures = 0;
  for (const job of data) {
    try {
      const order = await getOrder(job.order_id);
      if (!order) continue;
      const paid = order.status === "paid";
      const pending = order.status === "pending";
      const shipped = paid && Boolean(order.trackingCode);
      const orderUrl = new URL(`/pedido/${order.id}`, store.url).href;
      if (whatsapp.success && job.event.startsWith("whatsapp_") && order.customer.whatsappConsent) {
        const pixDue = pending && order.pix && Date.parse(order.pix.expiresAt) > Date.now();
        if (job.event === "whatsapp_pix" ? pixDue : shipped) {
          const sent = await sendOrderWhatsApp(whatsapp.data, job.event, order.customer.phone, [
            order.number, job.event === "whatsapp_shipped" ? order.trackingCode! : orderUrl,
          ]);
          if (!sent) throw new Error("WhatsApp indisponível.");
        }
      }
      const eligible = job.event === "created" ? pending : job.event === "paid" ? paid :
        job.event === "shipped" ? shipped : job.event === "refunded" && order.status === "refunded";
      if (eligible) {
        const label = job.event === "paid" ? "Pagamento aprovado" : job.event === "refunded" ? "Reembolso confirmado" : job.event === "shipped" ? "Pedido enviado" : "Pedido recebido";
        const lines = [`${label} — ${order.number}`, `Acompanhe o pedido: ${orderUrl}`];
        if (job.event === "created" && order.pix) lines.push(`Pix copia e cola: ${order.pix.qrCode}`);
        if (job.event === "paid") lines.push(`Produtos digitais: ${new URL("/conta", store.url).href}`);
        if (job.event === "shipped") lines.push("Código de rastreio: " + order.trackingCode);
        const html = await renderOrderEmail({ title: label, order: order.number, url: orderUrl,
          accountUrl: job.event === "paid" ? new URL("/conta", store.url).href : undefined,
          tracking: job.event === "shipped" ? order.trackingCode ?? undefined : undefined,
          pix: job.event === "created" ? order.pix?.qrCode : undefined });
        const sent = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json",
            "Idempotency-Key": `magazine-caze/order-event/${order.id}/${job.event}` },
          body: JSON.stringify({ from, to: [order.customer.email], subject: `${label} | ${store.name}`, html, text: lines.join("\n\n") }),
          signal: AbortSignal.timeout(3000),
        });
        if (!sent.ok) throw new Error("Envio indisponível.");
      }
      const result = await db.from("order_notifications").update({ sent_at: new Date().toISOString() }).eq("id", job.id);
      if (result.error) failures++;
    } catch {
      failures++;
    }
  }
  return Response.json({ checked: data.length, failures }, { status: failures ? 503 : 200 });
}
