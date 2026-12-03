import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("Pix agenda um lembrete único somente quando autorizado no checkout", async ({ request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const keys = [randomUUID(), randomUUID()];
  try {
    const product = await db.from("products").select("id").eq("slug", "enem-completo-2027").single();
    expect(product.error).toBeNull();
    for (const [i, key] of keys.entries()) {
      const place = () => request.post("/api/checkout", {
        headers: { "Idempotency-Key": key },
        data: {
          items: [{ id: product.data!.id, quantity: 1 }], method: "pix",
          customer: { name: "Cliente de Pix", email: key + "@example.com", cpf: "52998224725", phone: "85912345678", pixReminder: i === 0 },
        },
      });
      const order = await place();
      expect(order.ok()).toBe(true);
      const { orderId } = await order.json();
      const repeat = await place();
      expect((await repeat.json()).orderId).toBe(orderId);
      const scheduled = await db.from("order_notifications").select("available_at").eq("order_id", orderId).eq("event", "pix_expiring");
      expect(scheduled.error).toBeNull();
      expect(scheduled.data).toHaveLength(i === 0 ? 1 : 0);
      if (i === 0) {
        const payment = await db.from("orders").select("payment_data").eq("id", orderId).single();
        const expiration = Date.parse(payment.data!.payment_data.pix.expiresAt);
        expect(expiration - Date.parse(scheduled.data![0].available_at)).toBe(10 * 60_000);
      }
    }
  } finally {
    await db.from("orders").delete().in("checkout_key", keys);
  }
});
