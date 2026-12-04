import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("relatório financeiro agrega pagamentos no dia local e restringe acesso", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID().slice(0, 8);
  const email = "relatorio-" + key + "@example.com";
  const password = "senha-relatorio-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const userId = user.data.user!.id;
  const numbers = ["REL-" + key + "-A", "REL-" + key + "-B", "REL-" + key + "-C"];
  try {
    expect((await db.from("profiles").update({ role: "operador" }).eq("id", userId)).error).toBeNull();
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).ok()).toBe(true);
    const path = "/admin/fiscal/relatorios?inicio=2019-06-10&fim=2019-06-10";
    expect((await page.request.get(path)).status()).toBe(404);
    expect((await db.from("profiles").update({ role: "financeiro" }).eq("id", userId)).error).toBeNull();
    const common = { customer: { name: "Comprador", email: "comprador@example.com" }, payment_method: "pix", created_at: "2019-06-10T12:00:00Z" };
    const inserted = await db.from("orders").insert([
      { ...common, number: numbers[0], status: "paid", paid_at: "2019-06-11T02:20:00Z", subtotal_cents: 2500, discount_cents: 500, total_cents: 2000, refunded_cents: 700 },
      { ...common, number: numbers[1], status: "refunded", paid_at: "2019-06-10T18:00:00Z", subtotal_cents: 4000, discount_cents: 0, total_cents: 4000, refunded_cents: 4000 },
      { ...common, number: numbers[2], status: "pending", paid_at: null, subtotal_cents: 2100, discount_cents: 0, total_cents: 2100, refunded_cents: 0 },
    ]).select("id, number");
    expect(inserted.error).toBeNull();
    const product = await db.from("products").select("id,slug,title,type").eq("type", "ebook").limit(1).single();
    expect(product.error).toBeNull();
    expect((await db.from("order_items").insert({
      order_id: inserted.data!.find((row) => row.number === numbers[0])!.id, product_id: product.data!.id,
      slug: product.data!.slug, title: product.data!.title, type: product.data!.type, quantity: 1, unit_price_cents: 2500,
    })).error).toBeNull();

    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Relatório de vendas" })).toBeVisible();
    const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const day = page.getByRole("table", { name: "Pagamentos por dia" }).getByRole("row").filter({ hasText: "10/06/2019" });
    await expect(day).toContainText(money(60));
    await expect(day).toContainText(money(40));
    await expect(day).toContainText(money(7));
    await expect(page.getByText("66,7%")).toBeVisible();
    await expect(page.getByRole("table", { name: "Até 50 produtos por valor dos itens" })
      .getByRole("row").filter({ hasText: product.data!.title })).toContainText(money(20));
  } finally {
    await db.from("orders").delete().in("number", numbers);
    await db.auth.admin.deleteUser(userId);
  }
});

test("reembolso parcial acumula por pagamento e só retira acesso no integral", async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const number = "REFUND-" + randomUUID();
  try {
    const product = await db.from("products").select("id,slug,title,type").eq("type", "ebook").limit(1).single();
    expect(product.error).toBeNull();
    const order = await db.from("orders").insert({
      number, customer: { name: "Cliente", email: "refund@example.com" },
      subtotal_cents: 4000, total_cents: 4000, payment_method: "pix", payment_id: "refund-test-" + number,
    }).select("id,payment_id").single();
    expect(order.error).toBeNull();
    const { id, payment_id: payment } = order.data!;
    expect((await db.from("order_items").insert({
      order_id: id, product_id: product.data!.id, slug: product.data!.slug, title: product.data!.title,
      type: product.data!.type, quantity: 1, unit_price_cents: 4000,
    })).error).toBeNull();

    const sync = async (amount: number | null, full = false, reference = payment) => {
      const result = await db.rpc("sync_checkout_refund", { p_order: id, p_payment: reference, p_amount: amount, p_full: full });
      expect(result.error).toBeNull();
      return result.data;
    };
    const state = async () => (await db.from("orders").select("status,refunded_cents").eq("id", id).single()).data;
    const access = async () => (await db.from("entitlements").select("id").eq("order_id", id)).data;
    expect(await sync(1200)).toBe(true);
    expect(await sync(500)).toBe(true);
    expect(await sync(3000, false, "outro-pagamento")).toBe(false);
    expect(await state()).toEqual({ status: "paid", refunded_cents: 1200 });
    expect(await access()).toHaveLength(1);
    expect(await sync(2000)).toBe(true);
    expect(await state()).toEqual({ status: "paid", refunded_cents: 2000 });
    expect(await sync(null, true)).toBe(true);
    expect(await sync(1200)).toBe(true);
    expect(await state()).toEqual({ status: "refunded", refunded_cents: 4000 });
    expect(await access()).toEqual([]);
  } finally {
    await db.from("orders").delete().eq("number", number);
  }
});
