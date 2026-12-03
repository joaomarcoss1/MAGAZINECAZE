import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("duas variações do mesmo produto mantêm preço, SKU e estoque próprios", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: product, error } = await db.from("products").insert({
    slug: "fixture-variantes", title: "Camiseta de teste", type: "fisico", category_slug: "achadinhos", stock: 0, price_cents: 1000,
  }).select("id").single();
  expect(error).toBeNull();
  const id = product!.id;
  const key = randomUUID();
  try {
    const variants = await db.from("product_variants").insert([
      { product_id: id, sku: "VARIANTE-P", options: { tamanho: "P" }, stock: 1, price_cents: 2500 },
      { product_id: id, sku: "VARIANTE-M", options: { tamanho: "M" }, stock: 1, price_cents: 3500 },
    ]).select("id,sku");
    expect(variants.error).toBeNull();
    await page.goto("/produto/fixture-variantes");
    const selector = page.getByLabel("Opção do produto");
    for (const variant of variants.data!) {
      await selector.selectOption(variant.id);
      await page.getByRole("button", { name: /Adicionar ao carrinho|Adicionado/ }).first().click();
    }
    await selector.selectOption(variants.data![0].id);
    await page.getByRole("button", { name: /Adicionar ao carrinho|Adicionado/ }).first().click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("caze-cart")!).state.items
      .map((item: { quantity: number }) => item.quantity))).toEqual([2, 1]);
    await page.goto("/carrinho");
    await expect(page.getByText("Camiseta de teste — tamanho: P")).toBeVisible();
    await expect(page.getByText("Camiseta de teste — tamanho: M")).toBeVisible();

    const data = {
      method: "pix",
      customer: { name: "Cliente de Teste", email: "variante@example.com", cpf: "52998224725", phone: "85912345678" },
      address: { cep: "60160100", street: "Rua Teste", district: "Centro", city: "Fortaleza", number: "1", state: "CE" },
    };
    const missing = await page.request.post("/api/checkout", { data: { ...data, items: [{ id, quantity: 1 }] },
      headers: { "Idempotency-Key": randomUUID() } });
    expect(missing.status()).toBe(409);
    const placed = await page.request.post("/api/checkout", { data: { ...data,
      items: variants.data!.map((row) => ({ id, variantId: row.id, quantity: 1, priceCents: 1 })),
    }, headers: { "Idempotency-Key": key } });
    expect(placed.status()).toBe(200);
    const { orderId } = await placed.json();
    const items = await db.from("order_items").select("variant_sku,unit_price_cents").eq("order_id", orderId).order("unit_price_cents");
    expect(items.data).toEqual([{ variant_sku: "VARIANTE-P", unit_price_cents: 2500 }, { variant_sku: "VARIANTE-M", unit_price_cents: 3500 }]);
    const stock = () => db.from("product_variants").select("stock").eq("product_id", id);
    expect((await stock()).data?.map(({ stock }) => stock)).toEqual([0, 0]);
    expect((await db.rpc("close_checkout_order", { p_order: orderId, p_status: "cancelled" })).data).toBe(true);
    expect((await stock()).data?.map(({ stock }) => stock)).toEqual([1, 1]);
  } finally {
    await db.from("orders").delete().eq("checkout_key", key);
    await db.from("products").delete().eq("id", id);
  }
});
