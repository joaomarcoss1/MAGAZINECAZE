import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("recomenda produtos comprados no mesmo pedido pago e respeita publicação", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const anonymous = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const slug = "recomendacao-e2e-" + randomUUID();
  const slugs = [slug + "-a", slug + "-b", slug + "-c"];
  const titles = ["Curso principal de teste", "Curso complementar de teste", "Curso pendente de teste"];
  const numbers = ["REC-" + slug, "REC-PEND-" + slug];
  try {
    const products = await db.from("products").insert(slugs.map((s, i) => ({
      slug: s, title: titles[i], type: "curso", category_slug: "profissionalizantes", price_cents: 5000,
    }))).select("id,slug");
    expect(products.error).toBeNull();
    const [a, b, c] = slugs.map((s) => products.data!.find((row) => row.slug === s)!.id);
    const orders = await db.from("orders").insert(numbers.map((number, i) => ({
      number, status: i === 0 ? "paid" : "pending", paid_at: i === 0 ? new Date().toISOString() : null,
      payment_method: "pix", subtotal_cents: 10000, total_cents: 10000,
      customer: { name: "Cliente de Teste", email: slug + "@example.com" },
    }))).select("id,number");
    expect(orders.error).toBeNull();
    const [paid, pending] = numbers.map((number) => orders.data!.find((row) => row.number === number)!.id);
    const lines = [paid, pending].flatMap((order_id, i) => [0, i + 1].map((item) => ({
      order_id, product_id: [a, b, c][item], title: titles[item], slug: slugs[item], type: "curso", quantity: 1, unit_price_cents: 5000,
    })));
    expect((await db.from("order_items").insert(lines)).error).toBeNull();
    expect((await db.rpc("refresh_product_recommendations")).error).toBeNull();

    expect((await anonymous.rpc("product_recommendations", { p_product: a })).data).toEqual([{ product_id: b }]);
    expect((await anonymous.rpc("product_recommendations", { p_product: b })).data).toEqual([{ product_id: a }]);
    expect((await anonymous.from("product_purchase_pairs").select("product_id")).error).toBeTruthy();
    await page.goto("/produto/" + slugs[0]);
    await expect(page.getByRole("heading", { name: "Quem comprou também comprou" })).toBeVisible();
    await expect(page.getByRole("heading", { name: titles[1] })).toBeVisible();
    await page.getByRole("button", { name: "Adicionar os dois ao carrinho" }).click();
    await expect(page).toHaveURL(/\/carrinho$/);
    await expect(page.getByRole("link", { name: titles[0], exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: titles[1], exact: true })).toBeVisible();
    await page.goto("/produto/" + slugs[2]);
    await expect(page.getByRole("heading", { name: "Produtos relacionados" })).toBeVisible();

    expect((await db.from("products").update({ active: false }).eq("id", b)).error).toBeNull();
    expect((await anonymous.rpc("product_recommendations", { p_product: a })).data).toEqual([]);
    expect((await db.from("products").update({ active: true }).eq("id", b)).error).toBeNull();
    expect((await db.from("orders").update({ status: "refunded" }).eq("id", paid)).error).toBeNull();
    expect((await db.rpc("refresh_product_recommendations")).error).toBeNull();
    expect((await anonymous.rpc("product_recommendations", { p_product: a })).data).toEqual([]);
  } finally {
    await db.from("orders").delete().in("number", numbers);
    await db.from("products").delete().in("slug", slugs);
    await db.rpc("refresh_product_recommendations");
  }
});
