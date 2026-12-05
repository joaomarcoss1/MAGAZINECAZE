import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { cookiePolicyVersion } from "../../src/lib/cookie-consent";

test("cron de compras rejeita chamadas sem credencial", async ({ request }) => {
  expect((await request.get("/api/cron/enviar-ga4")).status()).toBe(401);
});

test("a fila GA4 espera pagamento e descarta uma compra com consentimento revogado", async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const visitor = randomUUID();
  const keys = [randomUUID(), randomUUID()];
  const choice = (analytics: boolean) => db.from("cookie_consents").insert({
    visitor_id: visitor, policy_version: cookiePolicyVersion, analytics, marketing: false,
  });
  const fixture = await db.from("products").select("id,slug,title,type,price_cents").eq("slug", "marketing-digital-negocios-locais").single();
  expect(fixture.error).toBeNull();
  const product = fixture.data!;
  const checkout = (key: string) => db.rpc("create_checkout_with_ga4", {
    p_order: {
      number: "GA4-" + key, customer: { name: "Cliente de teste", email: "ga4-" + key + "@example.com" },
      subtotal_cents: product.price_cents, discount_cents: 0, shipping_cents: 0,
      total_cents: product.price_cents, payment_method: "pix",
    },
    p_items: [{
      product_id: product.id, slug: product.slug, title: product.title,
      type: product.type, unit_price_cents: product.price_cents, quantity: 1,
    }],
    p_key: key, p_digest: "a".repeat(64), p_visitor: visitor, p_policy: cookiePolicyVersion,
  });
  const paid = (order: string) => db.rpc("mark_order_paid", { p_order: order, p_payment: "fixture-ga4" });
  const claim = () => db.rpc("claim_ga4_purchases").throwOnError();
  try {
    expect((await choice(true)).error).toBeNull();
    const created = await checkout(keys[0]);
    expect(created.error).toBeNull();
    const order = created.data as string;
    expect((await checkout(keys[0])).data).toBe(order);
    expect((await claim()).data).not.toContainEqual(expect.objectContaining({ order_id: order }));
    expect((await paid(order)).data).toBe(true);
    expect((await paid(order)).data).toBe(false);
    const claimed = (await Promise.all([claim(), claim()]))
      .flatMap((batch) => batch.data).filter((job) => job.order_id === order);
    expect(claimed).toHaveLength(1);

    const lease = { p_order: order, p_lease: claimed[0].lease_id };
    const payload = () => db.rpc("ga4_purchase_payload", { ...lease, p_policy: cookiePolicyVersion }).throwOnError();
    const measured = (await payload()).data;
    expect(Object.keys(measured).sort()).toEqual(["discount_cents", "event_key", "items", "order_id", "paid_at", "shipping_cents", "subtotal_cents", "visitor"]);
    expect(measured.event_key).not.toBe(order);
    expect(measured.items).toEqual([{ item_id: product.id, quantity: 1, unit_price_cents: product.price_cents }]);
    expect((await choice(false)).error).toBeNull();
    expect((await payload()).data).toBeNull();
    expect((await db.rpc("finish_ga4_purchase", { ...lease, p_state: "discarded" })).data).toBe(true);
    expect((await db.rpc("finish_ga4_purchase", { ...lease, p_state: "sent" })).data).toBe(false);

    const optedOut = await checkout(keys[1]);
    expect(optedOut.error).toBeNull();
    expect((await paid(optedOut.data)).data).toBe(true);
    expect((await claim()).data).not.toContainEqual(expect.objectContaining({ order_id: optedOut.data }));
  } finally {
    await db.from("orders").delete().in("checkout_key", keys);
  }
});
