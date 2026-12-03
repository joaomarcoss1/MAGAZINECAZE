import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("perfil de conteúdo altera o catálogo e fica fora das áreas operacionais", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID().slice(0, 8);
  const email = "conteudo-" + key + "@example.com";
  const password = "senha-conteudo-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const userId = user.data.user!.id;
  const slug = "conteudo-" + key;
  try {
    expect((await db.from("profiles").update({ role: "conteudo" }).eq("id", userId)).error).toBeNull();
    const created = await db.from("products").insert({
      slug, title: "Conteúdo " + key, type: "ebook", category_slug: "ebooks",
      price_cents: 1200, status: "draft", active: false,
    }).select("id").single();
    expect(created.error).toBeNull();
    const id = created.data!.id;
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).ok()).toBe(true);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/produtos$/);
    await expect(page.getByRole("link", { name: "Pedidos", exact: true })).toHaveCount(0);
    await page.goto("/admin/produtos?q=" + key);
    await page.getByRole("button", { name: "Selecionar página" }).click();
    await page.getByLabel("Novo preço base (R$)").fill("28,00");
    await page.getByRole("button", { name: "Aplicar aos selecionados" }).click();
    await expect(page.getByText("1 produto atualizado.")).toBeVisible();
    await page.goto("/admin/produtos/" + id + "/historico");
    await expect(page.getByText("Preço base", { exact: true })).toBeVisible();
    for (const path of ["/admin/pedidos", "/admin/fiscal", "/admin/privacidade", "/admin/fornecedores"]) {
      expect((await page.request.get(path)).status()).toBe(404);
    }
    expect((await page.request.get("/api/admin/pedidos/exportar")).status()).toBe(403);
    const client = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    expect((await client.auth.signInWithPassword({ email, password })).error).toBeNull();
    await client.from("profiles").update({ role: "admin" }).eq("id", userId);
    expect((await client.from("profiles").select("role").eq("id", userId).single()).data?.role).toBe("conteudo");
    expect((await client.rpc("has_staff_area", { p_area: "financeiro" })).data).toBe(false);
  } finally {
    await db.from("products").delete().eq("slug", slug);
    await db.auth.admin.deleteUser(userId);
  }
});

test("operações e financeiro têm acessos distintos ao pedido", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID().slice(0, 8);
  const email = "papeis-" + key + "@example.com";
  const password = "senha-papeis-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const userId = user.data.user!.id;
  const number = "PAPEIS-" + key;
  const setRole = async (role: string) => {
    expect((await db.from("profiles").update({ role }).eq("id", userId)).error).toBeNull();
  };
  try {
    await setRole("operador");
    const order = await db.from("orders").insert({
      number, customer: { name: "Cliente de teste", email: "cliente-" + key + "@example.com" },
      status: "paid", fulfillment_status: "paid", paid_at: new Date().toISOString(),
      subtotal_cents: 1800, total_cents: 1800, payment_method: "pix", payment_id: "954137" + randomUUID().replace(/[^0-9]/g, "").slice(0, 12),
    }).select("id").single();
    expect(order.error).toBeNull();
    const id = order.data!.id;
    const product = await db.from("products").select("id,slug,title").eq("type", "fisico").limit(1).single();
    expect(product.error).toBeNull();
    expect((await db.from("order_items").insert({
      order_id: id, product_id: product.data!.id, slug: product.data!.slug, title: product.data!.title,
      type: "fisico", quantity: 1, unit_price_cents: 1800,
    })).error).toBeNull();

    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).ok()).toBe(true);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/pedidos$/);
    await expect(page.getByRole("link", { name: "Fiscal", exact: true })).toHaveCount(0);
    const orderUrl = "/admin/pedidos/" + id;
    const fiscalUrl = "/admin/fiscal/" + id;
    await page.goto(orderUrl);
    await expect(page.getByText("Reembolsar", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Iniciar separação" }).click();
    await expect(page.locator("ol").getByText(/Em separação/)).toBeVisible();
    expect((await page.request.get(fiscalUrl)).status()).toBe(404);
    expect((await page.request.get("/api/admin/pedidos/exportar")).status()).toBe(403);

    await setRole("financeiro");
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/fiscal$/);
    await page.goto(fiscalUrl);
    await expect(page.getByRole("heading", { name: "Notas fiscais do pedido " + number })).toBeVisible();
    await expect(page.getByText("Reembolsar", { exact: true })).toBeVisible();
    expect((await page.request.get(orderUrl)).status()).toBe(404);
    expect((await page.request.get("/admin/produtos")).status()).toBe(404);
    expect((await page.request.get("/api/admin/catalogo/arquivo")).status()).toBe(403);
  } finally {
    await db.from("orders").delete().eq("number", number);
    await db.auth.admin.deleteUser(userId);
  }
});
