import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("admin encontra rascunho por nome e por SKU de variação", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID().slice(0, 8);
  const email = "admin-produto-" + key + "@example.com";
  const password = "senha-catalogo-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const slug = "camera-rascunho-" + key;
  const title = "Câmera de estoque " + key;
  const sku = "LENTE-" + key;
  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", user.data.user!.id)).error).toBeNull();
    const product = await db.from("products").insert({
      slug, title, type: "fisico", category_slug: "achadinhos", price_cents: 1200, stock: 0, status: "draft", active: false,
    }).select("id").single();
    expect(product.error).toBeNull();
    expect((await db.from("product_variants").insert({
      product_id: product.data!.id, sku, options: { modelo: "Lente" }, price_cents: 1500, stock: 1,
    })).error).toBeNull();
    expect((await page.request.get("/produto/" + slug)).status()).toBe(404);
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).ok()).toBe(true);
    await page.goto("/admin/produtos");
    const query = page.getByRole("searchbox", { name: "Nome ou SKU" });
    await query.fill("camera " + key);
    await page.getByLabel("Situação").selectOption("draft");
    await page.getByRole("button", { name: "Filtrar produtos" }).click();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await expect(page.getByText("1 produto", { exact: true })).toBeVisible();
    await query.fill(sku.toLowerCase());
    await page.getByRole("button", { name: "Filtrar produtos" }).click();
    await expect(page).toHaveURL(new RegExp("q=" + sku.toLowerCase()));
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await page.getByLabel("Situação").selectOption("archived");
    await page.getByRole("button", { name: "Filtrar produtos" }).click();
    await expect(page.getByText("Nenhum produto nesta página.")).toBeVisible();
  } finally {
    await db.from("products").delete().eq("slug", slug);
    await db.auth.admin.deleteUser(user.data.user!.id);
  }
});

test("edição em lote rejeita preço promocional incompatível sem atualizar o restante", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID().slice(0, 8);
  const email = "admin-lote-" + key + "@example.com";
  const password = "senha-lote-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const slugs = ["lote-" + key + "-a", "lote-" + key + "-b"];

  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", user.data.user!.id)).error).toBeNull();
    const products = await db.from("products").insert(slugs.map((slug, i) => ({
      slug, title: "Produto Lote " + key + " " + i, category_slug: "ebooks", type: "ebook", price_cents: i ? 3000 : 2000,
      promo_price_cents: i ? 1500 : null, promo_starts_at: i ? "2026-01-01" : null, promo_ends_at: i ? "2099-01-01" : null,
    })));
    expect(products.error).toBeNull();
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).ok()).toBe(true);
    await page.goto("/admin/produtos?q=lote+" + key);
    await expect(page.getByText("2 produtos", { exact: true })).toBeVisible();
    const selectAll = page.getByRole("button", { name: "Selecionar página" });
    const apply = page.getByRole("button", { name: "Aplicar aos selecionados" });
    const updatePrice = async (amount: string) => {
      await selectAll.click();
      await page.getByLabel("Novo preço base (R$)").fill(amount);
      await apply.click();
    };
    const state = () => db.from("products").select("price_cents,status,active").in("slug", slugs).order("slug");
    await updatePrice("10,00");
    await expect(page.getByText(/maior que o preço promocional/)).toBeVisible();
    expect((await state()).data?.map((row) => row.price_cents)).toEqual([2000, 3000]);
    await updatePrice("24,99");
    await expect(page.getByText("2 produtos atualizados.")).toBeVisible();
    expect((await state()).data?.map((row) => row.price_cents)).toEqual([2499, 2499]);

    await page.getByLabel("Alterar", { exact: true }).selectOption("status");
    await page.getByLabel("Nova situação").selectOption("archived");
    await selectAll.click();
    await apply.click();
    await expect.poll(async () => (await state()).data?.every((row) => row.status === "archived" && !row.active)).toBe(true);
  } finally {
    await db.from("products").delete().in("slug", slugs);
    await db.auth.admin.deleteUser(user.data.user!.id);
  }
});

test("prévia administrativa e duplicação mantêm a cópia como rascunho", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID().slice(0, 8);
  const email = "admin-copia-" + key + "@example.com";
  const password = "senha-copia-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const slug = "copia-produto-" + key;
  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", user.data.user!.id)).error).toBeNull();
    const original = await db.from("products").insert({
      slug, title: "Original " + key, type: "fisico", category_slug: "achadinhos",
      price_cents: 1200, stock: 7, sku: "ORIG-" + key, subtitle: "Subtítulo da prévia",
    }).select("id").single();
    expect(original.error).toBeNull();
    const id = original.data!.id;
    expect((await db.from("product_variants").insert({
      product_id: id, sku: "OPCAO-" + key, options: { modelo: "Modelo A" }, price_cents: 1500, stock: 3,
    })).error).toBeNull();

    const edit = "/admin/produtos/" + id;
    expect(new URL((await page.request.get(edit + "/previa")).url()).pathname).not.toBe(edit + "/previa");
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).ok()).toBe(true);
    await page.goto(edit);
    await page.getByRole("link", { name: "Abrir prévia" }).click();
    await expect(page.getByRole("heading", { name: "Original " + key })).toBeVisible();
    await expect(page.getByText("Subtítulo da prévia")).toBeVisible();
    await expect(page.getByRole("list", { name: "Opções" })).toContainText("Modelo A");
    await page.getByRole("link", { name: "Voltar à edição" }).click();
    await page.getByRole("button", { name: "Duplicar como rascunho" }).click();
    await expect(page).not.toHaveURL(new RegExp(id + "$"));
    const copy = await db.from("products").select("id,slug,stock,sku,status,active,publish_at")
      .like("slug", slug + "-copia-%").single();
    expect(copy.error).toBeNull();
    expect(copy.data).toMatchObject({ stock: 0, sku: null, status: "draft", active: false, publish_at: null });
    const variants = await db.from("product_variants").select("sku,options,stock,price_cents").eq("product_id", copy.data!.id);
    expect(variants.data).toEqual([{ sku: expect.stringMatching(/^COPIA-/), options: { modelo: "Modelo A" }, stock: 0, price_cents: 1500 }]);
    expect((await page.request.get("/produto/" + copy.data!.slug)).status()).toBe(404);
    expect((await db.from("products").select("stock,active").eq("id", id).single()).data).toEqual({ stock: 7, active: true });
  } finally {
    await db.from("products").delete().like("slug", slug + "%");
    await db.auth.admin.deleteUser(user.data.user!.id);
  }
});
