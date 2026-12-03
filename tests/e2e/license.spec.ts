import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("licença de sistema só funciona para o produto pago e respeita o limite de dispositivos", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID();
  const slug = "sistema-e2e-" + key;
  const email = slug + "@example.com";
  const password = "senha-sistema-teste-123";
  const owner = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(owner.error).toBeNull();

  try {
    const product = await db.from("products").insert({
      slug, title: "Sistema de teste", type: "sistema", category_slug: "sistemas",
      price_cents: 5000, license_device_limit: 1,
    }).select("id").single();
    expect(product.error).toBeNull();
    const productId = product.data!.id;
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    const purchase = await page.request.post("/api/checkout", {
      headers: { "Idempotency-Key": key },
      data: {
        items: [{ id: productId, quantity: 1 }], method: "pix",
        customer: { name: "Titular de Teste", email, cpf: "52998224725", phone: "85912345678" },
      },
    });
    expect(purchase.ok()).toBe(true);
    const { orderId } = await purchase.json();
    expect((await request.get("/conta/licencas", { maxRedirects: 0 })).status()).toBe(307);
    expect((await db.rpc("customer_software_licenses", { p_user: owner.data.user!.id })).data).toEqual([]);

    expect((await db.from("products").update({ license_device_limit: 2 }).eq("id", productId)).error).toBeNull();
    expect((await page.request.post("/api/pedidos/" + orderId + "/simular")).ok()).toBe(true);
    const result = await db.rpc("customer_software_licenses", { p_user: owner.data.user!.id });
    expect(result.error).toBeNull();
    expect(result.data).toHaveLength(1);
    const license = result.data![0];
    expect(license.device_limit).toBe(1);
    const activate = (deviceId: string, product = productId) => request.post("/api/licencas/ativar", {
      headers: { Authorization: "Bearer " + license.license_key },
      data: { productId: product, deviceId },
    });

    const devices = [randomUUID(), randomUUID()];
    expect((await activate(devices[0], randomUUID())).status()).toBe(403);
    const responses = await Promise.all(devices.map((device) => activate(device)));
    expect(responses.map((response) => response.status()).sort()).toEqual([200, 409]);
    const activated = devices[responses.findIndex((response) => response.ok())];
    expect((await activate(activated)).status()).toBe(200);

    await page.goto("/conta/licencas");
    await expect(page.getByText("1 de 1 dispositivos ativados")).toBeVisible();
    await page.getByText("Mostrar chave").click();
    await expect(page.locator("code")).toBeVisible();

    const payment = await db.from("orders").select("payment_id").eq("id", orderId).single();
    expect((await db.rpc("close_checkout_order", { p_order: orderId, p_status: "refunded", p_payment: payment.data!.payment_id })).data).toBe(true);
    expect((await activate(activated)).status()).toBe(403);
    expect((await db.rpc("customer_software_licenses", { p_user: owner.data.user!.id })).data).toEqual([]);
  } finally {
    await db.from("orders").delete().eq("checkout_key", key);
    await db.from("products").delete().eq("slug", slug);
    await db.auth.admin.deleteUser(owner.data.user!.id);
  }
});
