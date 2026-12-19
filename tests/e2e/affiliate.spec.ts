import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("atribui o pedido apenas com consentimento e rejeita autoindicações", async ({ page, context, baseURL }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const keys = [randomUUID(), randomUUID(), randomUUID()];
  const email = "afiliado-" + keys[0] + "@example.com";
  const code = "TESTE-" + keys[0].slice(0, 12).toUpperCase();
  const affiliate = await db.auth.admin.createUser({ email, password: "senha-afiliado-teste-123", email_confirm: true });
  expect(affiliate.error).toBeNull();
  const user = affiliate.data.user!.id;
  const slug = "produto-afiliado-" + keys[0];
  try {
    const setup = await db.rpc("set_affiliate", { p_email: email, p_code: code, p_active: true });
    expect(setup.error).toBeNull();
    expect(setup.data).toBe(true);
    const before = await page.request.post("/api/afiliados/atribuir", { headers: { Origin: baseURL! }, data: { code } });
    expect(before.status()).toBe(403);

    await page.goto("/produto/enem-completo-2027?ref=" + code);
    const banner = page.getByRole("region", { name: "Preferências de cookies" });
    const attributed = page.waitForResponse((response) => response.url().endsWith("/api/afiliados/atribuir"));
    await banner.getByRole("button", { name: "Aceitar opcionais" }).click();
    expect((await attributed).status()).toBe(204);
    const cookie = (await context.cookies()).find((entry) => entry.name === "caze-afiliado");
    expect(cookie?.httpOnly).toBe(true);
    const expiresInDays = (cookie!.expires - Date.now() / 1000) / 86400;
    expect(expiresInDays).toBeGreaterThan(29.9);
    expect(expiresInDays).toBeLessThan(30.1);

    const product = await db.from("products").insert({
      slug, title: "Produto afiliado para teste", type: "curso", category_slug: "profissionalizantes",
      price_cents: 5000, affiliate_commission_bps: 1250,
    }).select("id").single();
    expect(product.error).toBeNull();
    async function buy(key: string, purchaser: string) {
      const result = await page.request.post("/api/checkout", {
        headers: { "Idempotency-Key": key },
        data: {
          items: [{ id: product.data!.id, quantity: 1 }], method: "pix",
          customer: { name: "Cliente indicado", email: purchaser, cpf: "52998224725", phone: "85912345678" },
        },
      });
      expect(result.ok()).toBe(true);
      const order = await db.from("orders").select("affiliate_user_id").eq("checkout_key", key).single();
      expect(order.error).toBeNull();
      return order.data!.affiliate_user_id;
    }

    expect(await buy(keys[0], "cliente-" + email)).toBe(user);
    const bought = await db.from("orders").select("id,payment_id").eq("checkout_key", keys[0]).single();
    expect(bought.error).toBeNull();
    const order = bought.data!;
    const commission = () => db.from("affiliate_commissions")
      .select("id,base_cents,commission_cents,rate_bps,voided_at").eq("order_id", order.id).maybeSingle();
    expect((await commission()).data).toBeNull();
    expect((await db.from("products").update({ affiliate_commission_bps: 3000 }).eq("id", product.data!.id)).error).toBeNull();
    expect((await page.request.post("/api/pedidos/" + order.id + "/simular")).ok()).toBe(true);
    const recorded = await commission();
    expect(recorded.error).toBeNull();
    expect(recorded.data).toMatchObject({ base_cents: 4750, commission_cents: 594, rate_bps: 1250, voided_at: null });

    const report = () => db.rpc("affiliate_commission_report", {
      p_from: new Date(Date.now() - 60_000).toISOString(), p_before: new Date(Date.now() + 60_000).toISOString(),
      p_after: recorded.data!.id - 1, p_through: recorded.data!.id,
    });
    expect((await report()).data).toEqual([expect.objectContaining({ email, commission_cents: 594 })]);
    const refund = await db.rpc("close_checkout_order", { p_order: order.id, p_status: "refunded", p_payment: order.payment_id });
    expect(refund.data).toBe(true);
    expect((await commission()).data?.voided_at).toBeTruthy();
    expect((await report()).data).toEqual([]);
    expect(await buy(keys[1], email)).toBeNull();
    const revoked = page.waitForResponse((response) => response.url().endsWith("/api/preferencias/cookies"));
    await page.getByRole("button", { name: "Gerenciar cookies" }).click();
    await banner.getByRole("button", { name: "Só necessários" }).click();
    expect((await revoked).ok()).toBe(true);
    await expect(banner).toBeHidden();
    expect((await context.cookies()).some((entry) => entry.name === "caze-afiliado")).toBe(false);
    expect(await buy(keys[2], "outro-" + email)).toBeNull();
  } finally {
    await db.from("orders").delete().in("checkout_key", keys);
    await db.from("products").delete().eq("slug", slug);
    await db.auth.admin.deleteUser(user);
  }
});
