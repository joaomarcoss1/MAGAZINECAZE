import { z } from "zod";
import { validCron } from "@/lib/security/cron";
import { createAdminClient } from "@/lib/supabase/server";
import { getOrder } from "@/lib/orders/store";
import { supplierOrderFields, type SupplierOrderItem } from "@/lib/supplier-orders";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!validCron(request)) return Response.json({ error: "Acesso negado." }, { status: 401 });
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_EMAIL_FROM;
  const db = createAdminClient();
  if (!db || !apiKey || !from || !process.env.MERCADOPAGO_ACCESS_TOKEN || process.env.DROPSHIPPING_EMAIL_ENABLED !== "1") {
    return Response.json({ error: "Repasse por e-mail indisponível." }, { status: 503 });
  }
  const result = await db.rpc("claim_supplier_emails");
  if (result.error || !Array.isArray(result.data)) return Response.json({ error: "Fila indisponível." }, { status: 503 });

  let failures = 0;
  for (const item of result.data as SupplierOrderItem[]) {
    try {
      const order = await getOrder(item.order_id);
      if (!order) throw new Error("Pedido indisponível.");
      if (order.status !== "paid") continue;
      const to = z.email().parse(item.recipient_email);
      const fields = supplierOrderFields(order, item);
      const sent = await fetch("https://api.resend.com/emails", {
        method: "POST", signal: AbortSignal.timeout(4000),
        headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json",
          "Idempotency-Key": "magazine-caze/supplier-item/" + item.order_item_id },
        body: JSON.stringify({ from, to: [to], subject: "Repasse Magazine Cazé · " + order.number + " · Item " + item.order_item_id,
          text: fields.map(([name, value]) => name + ": " + value).join("\n") }),
      });
      if (!sent.ok) throw new Error("Repasse não confirmado.");
      const receipt = z.object({ id: z.string().min(1) }).parse(await sent.json());
      const saved = await db.from("supplier_order_items").update({ status: "forwarded", email_id: receipt.id })
        .eq("order_item_id", item.order_item_id).eq("status", "pending");
      if (saved.error) throw saved.error;
    } catch {
      failures++;
    }
  }
  return Response.json({ checked: result.data.length, failures }, { status: failures ? 503 : 200 });
}
