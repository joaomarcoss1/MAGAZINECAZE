import { createHmac, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("webhook atualiza a linha do tempo uma vez e aceita rastreio atrasado", async ({ request, page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const product = await db.from("products").insert({
    slug: "rastreio-" + randomUUID(), title: "Produto para entrega", category_slug: "achadinhos",
    type: "fisico", price_cents: 3000, stock: 1,
  }).select("id").single();
  expect(product.error).toBeNull();
  const key = randomUUID();
  const providerId = randomUUID();
  const send = (event: string, tracking: string | null, label = providerId) => {
    const body = JSON.stringify({ event, data: { id: label, tracking, posted_at: "2026-01-02T12:00:00-03:00" } });
    const signature = createHmac("sha256", "melhor-envio-webhook-e2e").update(body).digest("base64");
    return request.post("/api/webhooks/melhorenvio", {
      headers: { "Content-Type": "application/json", "X-ME-Signature": signature }, data: body,
    });
  };
  try {
    const sale = await request.post("/api/checkout", {
      headers: { "Idempotency-Key": key },
      data: {
        items: [{ id: product.data!.id, quantity: 1 }], method: "pix",
        customer: { name: "Cliente de Teste", email: "rastreio@example.com", phone: "85912345678", cpf: "52998224725", whatsappConsent: true },
        address: { cep: "60160100", street: "Rua de Teste", number: "1", district: "Centro", city: "Fortaleza", state: "CE" },
      },
    });
    expect(sale.ok()).toBe(true);
    const { orderId } = await sale.json();
    expect((await request.post(`/api/pedidos/${orderId}/simular`)).ok()).toBe(true);
    expect((await db.rpc("advance_order_fulfillment", { p_order: orderId, p_status: "separating" })).data).toBe(true);
    expect((await db.from("order_shipping_labels").insert({ order_id: orderId, provider_id: providerId, sandbox: true })).error).toBeNull();

    const getOrder = () => db.from("orders").select("fulfillment_status,tracking_code").eq("id", orderId).single();
    const rejected = await request.post("/api/webhooks/melhorenvio", { data: { event: "order.delivered" } });
    expect(rejected.status()).toBe(401);
    expect((await send("order.delivered", null, randomUUID())).ok()).toBe(true);
    expect((await getOrder()).data?.fulfillment_status).toBe("separating");

    const posted = await Promise.all([send("order.posted", null), send("order.posted", null)]);
    expect(posted.every((response) => response.ok())).toBe(true);
    expect((await getOrder()).data).toEqual({ fulfillment_status: "shipped", tracking_code: null });
    const beforeCode = await db.rpc("claim_order_notifications", { p_email: false, p_whatsapp: true });
    expect(beforeCode.error).toBeNull();
    expect(beforeCode.data.some((row: { order_id: string; event: string }) => row.order_id === orderId && row.event === "whatsapp_shipped")).toBe(false);

    expect((await send("order.paused", null)).ok()).toBe(true);
    expect((await send("order.paused", null)).ok()).toBe(true);
    expect((await send("order.delivered", null)).ok()).toBe(true);
    expect((await send("order.posted", "TESTE123BR")).ok()).toBe(true);
    expect((await send("order.undelivered", "TESTE123BR")).ok()).toBe(true);
    expect((await getOrder()).data).toEqual({ fulfillment_status: "delivered", tracking_code: "TESTE123BR" });

    const events = await db.from("order_events").select("status").eq("order_id", orderId).order("id");
    expect(events.data?.map((row) => row.status)).toEqual(["paid", "separating", "shipped", "paused", "delivered"]);
    const queued = await db.from("order_notifications").select("event").eq("order_id", orderId);
    expect(queued.data?.map((row) => row.event).sort()).toEqual(["created", "delivered", "paid", "paused", "shipped", "whatsapp_pix", "whatsapp_shipped"]);
    const afterCode = await db.rpc("claim_order_notifications", { p_email: false, p_whatsapp: true });
    expect(afterCode.error).toBeNull();
    expect(afterCode.data.some((row: { order_id: string; event: string }) => row.order_id === orderId && row.event === "whatsapp_shipped")).toBe(true);

    await page.goto(`/pedido/${orderId}`);
    await expect(page.getByText(/Entrega requer atenção/)).toBeVisible();
    await expect(page.getByText("TESTE123BR", { exact: true })).toBeVisible();
  } finally {
    await db.from("orders").delete().eq("checkout_key", key);
    await db.from("products").delete().eq("id", product.data!.id);
  }
});
