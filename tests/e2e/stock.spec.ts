import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("50 pedidos disputam uma unidade, e a repetição não reserva outra", async ({ request }) => {
  test.setTimeout(90_000);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const created = await db.from("products").insert({
    slug: "fixture-ultima-unidade", title: "Última unidade de teste", type: "fisico",
    category_slug: "achadinhos", stock: 1, price_cents: 1200, promo_price_cents: 1000, promo_starts_at: "2020-01-01", promo_ends_at: "2099-01-01",
  }).select("id").single();
  expect(created.error).toBeNull();
  const productId = created.data!.id;
  const keys = Array.from({ length: 50 }, () => randomUUID());
  const makeOrder = (key: string, coupon?: string) => request.post("/api/checkout", {
    headers: { "Idempotency-Key": key },
    data: {
      items: [{ id: productId, quantity: 1 }], method: "pix", coupon,
      customer: { name: "Cliente de Teste", email: "estoque@example.com", cpf: "52998224725", phone: "85912345678" },
      address: { cep: "60160100", street: "Rua de Teste", number: "1", district: "Centro", city: "Fortaleza", state: "CE" },
    },
  });
  try {
    const items = [{ id: productId, quantity: 1 }];
    const invalid = await request.post("/api/frete", { data: { cep: "60160", items } });
    expect(invalid.status()).toBe(422);
    const freight = await request.post("/api/frete", { data: { cep: "60160100", items } });
    expect(freight.ok()).toBe(true);
    expect(await freight.json()).toEqual([{ id: "fixo", name: "Entrega padrão", carrier: "Magazine Cazé", priceCents: 1990, days: null }]);

    const responses = await Promise.all(keys.map((key) => makeOrder(key)));
    expect(responses.filter((response) => response.ok())).toHaveLength(1);
    expect(responses.filter((response) => response.status() === 409)).toHaveLength(49);
    const winner = responses.findIndex((response) => response.ok());
    const { orderId } = await responses[winner].json();
    expect((await (await makeOrder(keys[winner])).json()).orderId).toBe(orderId);
    expect((await db.from("products").select("stock").eq("id", productId).single()).data?.stock).toBe(0);
    const first = await db.rpc("close_checkout_order", { p_order: orderId, p_status: "cancelled" });
    expect(first.data).toBe(true);
    const again = await db.rpc("close_checkout_order", { p_order: orderId, p_status: "cancelled" });
    expect(again.data).toBe(false);
    expect((await db.from("products").select("stock").eq("id", productId).single()).data?.stock).toBe(1);
    expect((await db.from("coupons").insert({ code: "FIXTURE100", fixed_cents: 100, ends_at: "2099-01-01", total_limit: 1, cpf_limit: 1, product_id: productId })).error).toBeNull();
    const couponKey = randomUUID(); keys.push(couponKey);
    const discounted = await makeOrder(couponKey, "FIXTURE100");
    expect(discounted.ok()).toBe(true);
    const discountedId = (await discounted.json()).orderId;
    expect((await db.from("orders").select("discount_cents,total_cents").eq("id", discountedId).single()).data).toEqual({ discount_cents: 150, total_cents: 2840 });
    expect((await db.from("order_notifications").select("event").eq("order_id", discountedId).single()).data?.event).toBe("created");
    const charge = await db.from("orders").select("payment_id").eq("id", discountedId).single();
    const expired = await db.rpc("close_checkout_order", { p_order: discountedId, p_status: "expired", p_payment: charge.data?.payment_id });
    expect(expired.data).toBe(true);
    expect((await db.from("products").select("stock").eq("id", productId).single()).data?.stock).toBe(1);
  } finally {
    await db.from("orders").delete().in("checkout_key", keys);
    await db.from("coupons").delete().eq("code", "FIXTURE100");
    await db.from("products").delete().eq("id", productId);
  }
});

test("kit reserva os componentes e envio gera notificações só com consentimento", async ({ request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const rows = await db.from("products").insert([
    { slug: "fixture-kit", title: "Kit de teste", type: "fisico", category_slug: "achadinhos", price_cents: 2000, stock: 3 },
    { slug: "fixture-kit-item", title: "Item do kit", type: "fisico", category_slug: "achadinhos", price_cents: 1000, stock: 3 },
  ]).select("id,slug");
  expect(rows.error).toBeNull();
  const kit = rows.data!.find((row) => row.slug === "fixture-kit")!.id;
  const part = rows.data!.find((row) => row.slug === "fixture-kit-item")!.id;
  const key = randomUUID();
  try {
    const saved = await db.from("catalog_kit_components").insert({ kit_id: kit, product_id: part, quantity: 2 });
    expect(saved.error).toBeNull();
    const response = await request.post("/api/checkout", {
      headers: { "Idempotency-Key": key },
      data: {
        items: [{ id: kit, quantity: 1 }, { id: part, quantity: 1 }], method: "pix",
        customer: { name: "Cliente de Teste", email: "kits@example.com", cpf: "52998224725", phone: "85912345678", whatsappConsent: true },
        address: { cep: "60160100", street: "Rua de Teste", number: "1", district: "Centro", city: "Fortaleza", state: "CE" },
      },
    });
    expect(response.status()).toBe(200);
    const { orderId } = await response.json();
    const reserved = await db.from("stock_reservations").select("quantity").eq("order_id", orderId).eq("product_id", part).single();
    expect(reserved.data?.quantity).toBe(3);
    const paid = await request.post(`/api/pedidos/${orderId}/simular`);
    expect((await paid.json()).ok).toBe(true);
    expect((await db.rpc("advance_order_fulfillment", { p_order: orderId, p_status: "separating" })).data).toBe(true);
    const claim = () => db.rpc("reserve_shipping_label", { p_order: orderId, p_sandbox: true });
    expect((await claim()).data).toBe(false);
    const quote = await db.from("orders").update({ shipping_service: { id: "1", name: "PAC", carrier: "Correios" } }).eq("id", orderId);
    expect(quote.error).toBeNull();
    const claims = await Promise.all([claim(), claim()]);
    expect(claims.map((result) => result.error)).toEqual([null, null]);
    expect(claims.filter((result) => result.data)).toHaveLength(1);
    const shipped = await db.rpc("mark_order_shipped", { p_order: orderId, p_tracking: "TESTE123BR" });
    expect(shipped.data).toBe(true);
    expect((await db.rpc("advance_order_fulfillment", { p_order: orderId, p_status: "delivered" })).data).toBe(true);
    expect((await db.rpc("advance_order_fulfillment", { p_order: orderId, p_status: "returned" })).data).toBe(true);
    const events = await db.from("order_events").select("status").eq("order_id", orderId).order("id");
    expect(events.data?.map((event) => event.status)).toEqual(["paid", "separating", "shipped", "delivered", "returned"]);
    const queued = await db.from("order_notifications").select("event").eq("order_id", orderId);
    expect(queued.data?.map((row) => row.event).sort()).toEqual(["created", "delivered", "paid", "shipped", "whatsapp_pix", "whatsapp_shipped"]);
  } finally {
    await db.from("orders").delete().eq("checkout_key", key);
    await db.from("catalog_kit_components").delete().eq("kit_id", kit);
    await db.from("products").delete().in("id", [kit, part]);
  }
});
