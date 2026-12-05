import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { cookiePolicyVersion } from "../../src/lib/cookie-consent";

test("cron de compras da Meta exige credencial", async ({ request }) => {
  expect((await request.get("/api/cron/enviar-meta")).status()).toBe(401);
});

test("Meta usa consentimento de marketing independente e reserva um único envio", async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const visitor = randomUUID();
  const keys = [randomUUID(), randomUUID()];
  const choice = (marketing: boolean) => db.from("cookie_consents").insert({
    visitor_id: visitor, policy_version: cookiePolicyVersion, analytics: false, marketing,
  });
  const fixture = await db.from("products").select("id,slug,title,type,price_cents").eq("slug", "marketing-digital-negocios-locais").single();
  expect(fixture.error).toBeNull();
  const product = fixture.data!;
  const checkout = (key: string) => db.rpc("create_checkout_with_conversions", {
    p_order: {
      number: "META-" + key, customer: { name: "Cliente de teste", email: key + "@example.com" },
      subtotal_cents: product.price_cents, discount_cents: 0, shipping_cents: 0,
      total_cents: product.price_cents, payment_method: "pix",
    },
    p_items: [{
      product_id: product.id, slug: product.slug, title: product.title,
      type: product.type, unit_price_cents: product.price_cents, quantity: 1,
    }],
    p_key: key, p_digest: "a".repeat(64), p_policy: cookiePolicyVersion, p_analytics_visitor: visitor,
    p_marketing_visitor: visitor, p_user_agent: "fixture-agent", p_fbp: "fb.2.1796073200000.12345",
  }).throwOnError();
  const claim = () => db.rpc("claim_checkout_conversions", { p_provider: "meta" }).throwOnError();
  const paid = (order: string) => db.rpc("mark_order_paid", { p_order: order, p_payment: "fixture-meta" });
  const start = (order: string, lease: string) => db.rpc("start_meta_purchase", {
    p_order: order, p_lease: lease, p_policy: cookiePolicyVersion,
  }).throwOnError();
  try {
    expect((await choice(true)).error).toBeNull();
    const { data: first } = await checkout(keys[0]);
    expect((await checkout(keys[0])).data).toBe(first);
    expect((await claim()).data).not.toContainEqual(expect.objectContaining({ order_id: first }));
    expect((await paid(first)).data).toBe(true);
    expect((await db.rpc("claim_ga4_purchases")).data).not.toContainEqual(expect.objectContaining({ order_id: first }));
    const leased = (await claim()).data.find((job: { order_id: string }) => job.order_id === first);
    expect(leased).toBeDefined();
    const contenders = await Promise.all([start(first, leased.lease_id), start(first, leased.lease_id)]);
    expect(contenders.filter((result) => result.data !== null)).toHaveLength(1);
    expect(contenders.find((result) => result.data)?.data).toMatchObject({
      order_id: first, user_agent: "fixture-agent", fbp: "fb.2.1796073200000.12345",
    });
    expect((await db.rpc("finish_checkout_conversion", {
      p_provider: "meta", p_order: first, p_lease: leased.lease_id, p_state: "sent",
    })).data).toBe(true);
    expect((await claim()).data).not.toContainEqual(expect.objectContaining({ order_id: first }));

    const { data: second } = await checkout(keys[1]);
    expect((await paid(second)).data).toBe(true);
    const revokedJob = (await claim()).data.find((job: { order_id: string }) => job.order_id === second);
    expect((await choice(false)).error).toBeNull();
    expect((await start(second, revokedJob.lease_id)).data).toBeNull();
  } finally {
    await db.from("orders").delete().in("checkout_key", keys);
  }
});
