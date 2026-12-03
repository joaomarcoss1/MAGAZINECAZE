import { createAdminClient } from "@/lib/supabase/server";
import { getOrder } from "@/lib/orders/store";
import { trackingLabels } from "@/lib/orders/types";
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
      const canSendTracking = paid && Boolean(order.trackingCode);
      const fiscal = job.event.startsWith("fiscal_");
      const orderUrl = new URL(fiscal ? "/conta/notas" : `/pedido/${order.id}`, store.url).href;
      if (whatsapp.success && job.event.startsWith("whatsapp_") && order.customer.whatsappConsent) {
        const pixDue = pending && order.pix && Date.parse(order.pix.expiresAt) > Date.now();
        if (job.event === "whatsapp_pix" ? pixDue : canSendTracking) {
          const sent = await sendOrderWhatsApp(whatsapp.data, job.event, order.customer.phone, [
            order.number, job.event === "whatsapp_shipped" ? order.trackingCode! : orderUrl,
          ]);
          if (!sent) throw new Error("WhatsApp indisponível.");
        }
      }
      const trackingLabel = Object.hasOwn(trackingLabels, job.event)
        ? trackingLabels[job.event as keyof typeof trackingLabels] : undefined;
      const eligible = fiscal ? Boolean(order.customer.email) && (paid || order.status === "refunded") :
        job.event === "created" ? pending : job.event === "paid" || trackingLabel ? paid :
        job.event === "refunded" && order.status === "refunded";
      if (eligible) {
        const label = fiscal ? "Nota fiscal disponível" : trackingLabel ?? (job.event === "paid" ? "Pagamento aprovado" : job.event === "refunded" ? "Reembolso confirmado" : "Pedido recebido");
        const linkLabel = fiscal ? "Acessar PDF e XML em Minha conta" : "Acompanhar pedido";
        const lines = [`${label} — ${order.number}`, linkLabel + " " + orderUrl];
        if (job.event === "created" && order.pix) lines.push(`Pix copia e cola: ${order.pix.qrCode}`);
        if (job.event === "paid") lines.push(`Produtos digitais: ${new URL("/conta", store.url).href}`);
        const tracking = trackingLabel ? order.trackingCode ?? undefined : undefined;
        if (tracking) lines.push("Código de rastreio: " + tracking);
        const html = await renderOrderEmail({ title: label, order: order.number, url: orderUrl, linkLabel,
          accountUrl: job.event === "paid" ? new URL("/conta", store.url).href : undefined,
          tracking,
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
