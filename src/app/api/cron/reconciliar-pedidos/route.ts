import { metric } from "@vercel/functions";
import { validCron } from "@/lib/security/cron";
import { createAdminClient } from "@/lib/supabase/server";
import { mercadoPagoProvider, searchMercadoPagoPayments, cancelMercadoPagoPayment } from "@/lib/payments/mercadopago";
import { getOrder, setOrderStatus } from "@/lib/orders/store";
import { syncPayment } from "@/lib/payments/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!validCron(request)) {
    return Response.json({ error: "Acesso negado." }, { status: 401 });
  }
  const db = createAdminClient();
  if (!db || !process.env.MERCADOPAGO_ACCESS_TOKEN) return Response.json({ error: "Configuração incompleta." }, { status: 503 });
  const { data, error } = await db.from("orders").select("id").eq("status", "pending")
    .lt("created_at", new Date(Date.now() - 5 * 60_000).toISOString())
    .order("reconciled_at", { ascending: true, nullsFirst: true }).order("created_at").limit(20);
  if (error) return Response.json({ error: "Não foi possível consultar pedidos." }, { status: 503 });
  let failures = 0;
  for (let i = 0; i < data.length; i += 4) {
    await Promise.all(data.slice(i, i + 4).map(async ({ id }) => {
      let outcome: "processed" | "skipped" | "error" = "skipped";
      try {
        const order = await getOrder(id);
        if (!order || order.status !== "pending") return;
        const expired = order.paymentMethod === "pix" && Boolean(order.reservationEndsAt && Date.parse(order.reservationEndsAt) < Date.now());
        const payments = order.paymentMethod === "pix" && order.paymentId
          ? [await mercadoPagoProvider.getPayment(order.paymentId)] : await searchMercadoPagoPayments(id);
        const payment = payments.find((p) => p.status === "approved") ??
          (order.paymentMethod === "pix" || !order.checkoutUrl ? payments[0] : undefined);
        if (!payment && expired) await setOrderStatus(order.id, "expired");
        if (payment) {
          const trusted = await syncPayment(payment, expired);
          if (trusted && expired && payment.status === "pending") {
            await cancelMercadoPagoPayment(payment.id);
            await syncPayment(await mercadoPagoProvider.getPayment(payment.id), true);
          }
        }
        outcome = "processed";
      } catch {
        outcome = "error";
        failures++;
      } finally {
        const updated = await db.from("orders").update({ reconciled_at: new Date().toISOString() }).eq("id", id);
        if (updated.error) {
          outcome = "error";
          failures++;
        }
        if (outcome !== "skipped") {
          const entry = JSON.stringify({ event: "payment.reconcile", orderId: id, outcome });
          if (outcome === "error") console.error(entry);
          else console.info(entry);
        }
      }
    }));
  }
  metric("payment.reconcile.checked", data.length);
  metric("payment.reconcile.failures", failures);
  return Response.json({ checked: data.length, failures }, { status: failures ? 503 : 200 });
}
