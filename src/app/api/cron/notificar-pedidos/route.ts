import { createAdminClient } from "@/lib/supabase/server";
import { getOrder } from "@/lib/orders/store";
import { mercadoPagoProvider } from "@/lib/payments/mercadopago";
import { trackingLabels, type Order } from "@/lib/orders/types";
import { store } from "@/lib/config";
import { renderOrderEmail } from "@/lib/notifications/order-email";
import { sendOrderWhatsApp, whatsappSettings } from "@/lib/notifications/whatsapp";
import { validCron } from "@/lib/security/cron";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function confirmedPendingPix(order: Order) {
  if (order.status !== "pending" || !order.pix || !order.paymentId || Date.parse(order.pix.expiresAt) <= Date.now()) return false;
  const payment = await mercadoPagoProvider.getPayment(order.paymentId);
  return payment.status === "pending" && payment.id === order.paymentId && payment.orderId === order.id
    && payment.totalCents === order.totalCents && payment.currency === "BRL" && payment.method === "pix"
    && Date.parse(order.pix.expiresAt) > Date.now();
}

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
  if (emailEnabled) {
    const reminders = await db.rpc("queue_access_expiry_notices");
    if (reminders.error) return Response.json({ error: "Não foi possível enfileirar avisos de validade." }, { status: 503 });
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
      const pixReminder = job.event === "pix_expiring";
      const fiscal = job.event.startsWith("fiscal_");
      const accessNotice = job.event.startsWith("access_");
      const accessResend = job.event.startsWith("resend_access_");
      const currentAccess = paid && accessResend ? await db.from("entitlements").select("id")
        .eq("order_id", order.id).or("expires_at.is.null,expires_at.gt." + new Date().toISOString()).limit(1) : null;
      if (currentAccess?.error) throw currentAccess.error;
      const expiry = accessNotice ? await db.from("entitlements").select("expires_at,product_id")
        .eq("id", job.event.slice(7)).eq("order_id", order.id).gt("expires_at", new Date().toISOString()).maybeSingle() : null;
      if (expiry?.error) throw expiry.error;
      const accessItem = expiry?.data && order.items.find((item) => item.productId === expiry.data?.product_id);
      const orderUrl = new URL(fiscal ? "/conta/notas" : accessNotice || accessResend ? "/conta" : `/pedido/${order.id}`, store.url).href;
      if (whatsapp.success && job.event.startsWith("whatsapp_") && order.customer.whatsappConsent) {
        const pixDue = job.event === "whatsapp_pix" && await confirmedPendingPix(order);
        if (job.event === "whatsapp_pix" ? pixDue : canSendTracking) {
          const sent = await sendOrderWhatsApp(whatsapp.data, job.event, order.customer.phone, [
            order.number, job.event === "whatsapp_shipped" ? order.trackingCode! : orderUrl,
          ]);
          if (!sent) throw new Error("WhatsApp indisponível.");
        }
      }
      const trackingLabel = Object.hasOwn(trackingLabels, job.event)
        ? trackingLabels[job.event as keyof typeof trackingLabels] : undefined;
      const eligible = accessResend ? Boolean(currentAccess?.data?.length && order.customer.email) : pixReminder ? order.customer.pixReminder === true && await confirmedPendingPix(order) : accessNotice ? paid && Boolean(accessItem && order.customer.email) : fiscal ? Boolean(order.customer.email) && (paid || order.status === "refunded") :
        job.event === "created" ? pending : job.event === "paid" || trackingLabel ? paid :
        job.event === "refunded" && order.status === "refunded";
      if (eligible) {
        const label = accessResend ? "Instruções de acesso do pedido" : pixReminder ? "Seu Pix está perto de vencer" : accessNotice ? "Acesso digital perto do vencimento" : fiscal ? "Nota fiscal disponível" : trackingLabel ?? (job.event === "paid" ? "Pagamento aprovado" : job.event === "refunded" ? "Reembolso confirmado" : "Pedido recebido");
        const linkLabel = pixReminder ? "Ver QR Code e copiar Pix" : accessNotice || accessResend ? "Ver meus produtos" : fiscal ? "Acessar PDF e XML em Minha conta" : "Acompanhar pedido";
        const lines = [`${label} — ${order.number}`, linkLabel + " " + orderUrl];
        const message = accessItem && expiry?.data?.expires_at ? accessItem.title + " · Acesso até " + formatDate(expiry.data.expires_at) : undefined;
        if (message) lines.push(message);
        if (job.event === "created" && order.pix) lines.push(`Pix copia e cola: ${order.pix.qrCode}`);
        if (job.event === "paid") lines.push(`Produtos digitais: ${new URL("/conta", store.url).href}`);
        const tracking = trackingLabel ? order.trackingCode ?? undefined : undefined;
        if (tracking) lines.push("Código de rastreio: " + tracking);
        const html = await renderOrderEmail({ title: label, order: order.number, url: orderUrl, linkLabel, message,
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
