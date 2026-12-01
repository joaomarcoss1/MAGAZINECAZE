import { createAdminClient } from "@/lib/supabase/server";
import { getOrder } from "@/lib/orders/store";
import { store } from "@/lib/config";
import { renderOrderEmail } from "@/lib/notifications/order-email";
import { validCron } from "@/lib/security/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!validCron(request)) return Response.json({ error: "Acesso negado." }, { status: 401 });
  const db = createAdminClient();
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_EMAIL_FROM;
  if (!db || !apiKey || !from || !process.env.MERCADOPAGO_ACCESS_TOKEN) {
    return Response.json({ error: "Configuração incompleta." }, { status: 503 });
  }
  const { data, error } = await db.rpc("claim_order_notifications");
  if (error || !Array.isArray(data)) return Response.json({ error: "Fila indisponível." }, { status: 503 });
  let failures = 0;
  for (const job of data) {
    try {
      const order = await getOrder(job.order_id);
      if (!order) continue;
      const eligible = job.event === "created" ? order.status === "pending" : job.event === "paid" ? order.status === "paid" : order.status === "refunded";
      if (eligible) {
        const label = job.event === "paid" ? "Pagamento aprovado" : job.event === "refunded" ? "Reembolso confirmado" : "Pedido recebido";
        const orderUrl = new URL(`/pedido/${order.id}`, store.url).href;
        const lines = [`${label} — ${order.number}`, `Acompanhe o pedido: ${orderUrl}`];
        if (job.event === "created" && order.pix) lines.push(`Pix copia e cola: ${order.pix.qrCode}`);
        if (job.event === "paid") lines.push(`Produtos digitais: ${new URL("/conta", store.url).href}`);
        const html = await renderOrderEmail({ title: label, order: order.number, url: orderUrl,
          accountUrl: job.event === "paid" ? new URL("/conta", store.url).href : undefined,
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
