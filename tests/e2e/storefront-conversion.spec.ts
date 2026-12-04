import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("conversão usa visitas autorizadas e conta uma compra por visita", async ({ page, baseURL }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const db = createClient(url!, serviceKey);
  const email = "metricas-" + randomUUID() + "@example.com";
  const password = "senha-metricas-teste-123";
  const admin = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(admin.error).toBeNull();
  const id = admin.data.user!.id;
  const checkout = randomUUID();
  try {
    const read = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    expect((await db.from("profiles").update({ role: "financeiro" }).eq("id", id)).error).toBeNull();
    expect((await read.auth.signInWithPassword({ email, password })).error).toBeNull();
    const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    const stats = async () => {
      const result = await read.rpc("admin_visit_conversion", { p_from: day(-1), p_to: day(1) });
      expect(result.error).toBeNull();
      return result.data as {
        visits: number; with_view_item: number; with_add_to_cart: number; with_begin_checkout: number; with_order: number; with_payment: number;
      };
    };
    const baseline = await stats();
    const headers = { Origin: baseURL! };
    const record = () => page.request.post("/api/metricas/visita", { headers });
    expect((await record()).status()).toBe(204);
    expect(await stats()).toEqual(baseline);

    await page.goto("/produto/enem-completo-2027");
    const banner = page.getByRole("region", { name: "Preferências de cookies" });
    const registered = page.waitForResponse((response) => response.url().endsWith("/api/metricas/visita"));
    const eventResponse = (event: string) => page.waitForResponse((response) =>
      response.url().endsWith("/api/metricas/eventos") && response.request().postDataJSON()?.event === event);
    const viewed = eventResponse("view_item");
    await banner.getByRole("button", { name: "Aceitar opcionais" }).click();
    expect((await registered).status()).toBe(204);
    expect((await viewed).status()).toBe(204);
    const added = eventResponse("add_to_cart");
    const began = eventResponse("begin_checkout");
    await page.getByRole("button", { name: "Comprar agora" }).first().click();
    expect((await added).status()).toBe(204);
    expect((await began).status()).toBe(204);
    await expect.poll(async () => (await stats()).with_view_item).toBe(baseline.with_view_item + 1);
    expect((await stats()).with_add_to_cart).toBe(baseline.with_add_to_cart + 1);
    expect((await stats()).with_begin_checkout).toBe(baseline.with_begin_checkout + 1);
    expect((await record()).status()).toBe(204);
    const withVisit = await stats();
    expect(withVisit.visits).toBeGreaterThan(baseline.visits);

    const product = await db.from("products").select("id").eq("slug", "enem-completo-2027").single();
    expect(product.error).toBeNull();
    const result = await page.request.post("/api/checkout", {
      headers: { "Idempotency-Key": checkout },
      data: { items: [{ id: product.data!.id, quantity: 1 }], method: "pix",
        customer: { name: "Cliente de métricas", email: checkout + "@example.com", cpf: "52998224725", phone: "85912345678" } },
    });
    expect(result.ok()).toBe(true);
    const { orderId } = await result.json();
    expect((await stats()).with_order).toBe(baseline.with_order + 1);
    expect((await page.request.post("/api/pedidos/" + orderId + "/simular")).ok()).toBe(true);
    expect((await stats()).with_payment).toBe(baseline.with_payment + 1);

    await page.getByRole("button", { name: "Gerenciar cookies" }).click();
    const revoke = page.waitForResponse((response) => response.url().endsWith("/api/preferencias/cookies"));
    await banner.getByRole("button", { name: "Só necessários" }).click();
    expect((await revoke).ok()).toBe(true);
    const beforeRevoked = await stats();
    expect((await record()).status()).toBe(204);
    expect(await stats()).toEqual(beforeRevoked);
  } finally {
    await db.from("orders").delete().eq("checkout_key", checkout);
    await db.auth.admin.deleteUser(id);
  }
});
