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
