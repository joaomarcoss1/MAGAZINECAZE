import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("admin cadastra um fornecedor e vincula condições a um produto físico", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const suffix = randomUUID().slice(0, 8);
  const name = "Fornecedor de teste " + suffix;
  const email = `admin-fornecedor-${suffix}@example.com`;
  const password = "senha-fornecedor-teste-123";
  const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(error).toBeNull();
  const adminId = created.user!.id;
  const slug = "produto-do-fornecedor-" + suffix;
  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", adminId)).error).toBeNull();
    const product = await db.from("products").insert({
      slug, title: "Produto físico de teste", type: "fisico", category_slug: "achadinhos", price_cents: 5000, stock: 1,
    }).select("id").single();
    expect(product.error).toBeNull();
    const productId = product.data!.id;

    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    await page.goto("/admin/fornecedores");
    const supplierForm = page.getByRole("form", { name: "Novo fornecedor" });
    await supplierForm.getByLabel("Nome do fornecedor").fill(name);
    await supplierForm.getByLabel("E-mail de pedidos").fill("pedidos@example.com");
    await supplierForm.getByRole("button", { name: "Cadastrar fornecedor" }).click();
    const editSupplier = page.getByRole("form", { name: "Editar " + name });
    await expect(editSupplier).toBeVisible();

    const supplier = await db.from("suppliers").select("id,dispatch_channel,order_email").eq("name", name).single();
    expect(supplier.data).toMatchObject({ dispatch_channel: "email", order_email: "pedidos@example.com" });
    const supplierId = supplier.data!.id;

    await page.goto(`/admin/produtos/${productId}`);
    const terms = page.getByRole("form", { name: "Fornecedor do produto" });
    await terms.getByRole("combobox", { name: "Fornecedor" }).selectOption(supplierId);
    await terms.getByLabel("SKU no fornecedor").fill("F-123");
    await terms.getByLabel("Custo unitário (R$)").fill("28,75");
    await terms.getByLabel("Prazo de postagem (dias corridos)").fill("3");
    await terms.getByLabel("Margem-alvo (%)").fill("25,50");
    await terms.getByRole("button", { name: "Salvar vínculo" }).click();
    await expect(terms.getByRole("status")).toHaveText("Vínculo salvo.");

    const saved = await db.from("product_suppliers").select("supplier_id,supplier_sku,unit_cost_cents,dispatch_days,target_margin_bps")
      .eq("product_id", productId).single();
    expect(saved.data).toEqual({ supplier_id: supplierId, supplier_sku: "F-123", unit_cost_cents: 2875, dispatch_days: 3, target_margin_bps: 2550 });
    const conversion = await db.from("products").update({ type: "ebook" }).eq("id", productId);
    expect(conversion.error?.code).toBe("23503");
    const publicDb = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    expect((await publicDb.from("product_suppliers").select("unit_cost_cents").eq("product_id", productId)).data).toBeNull();

    await page.goto("/admin/fornecedores");
    await editSupplier.getByLabel("Fornecedor ativo").uncheck();
    await editSupplier.getByRole("button", { name: "Salvar fornecedor" }).click();
    await expect(editSupplier.getByRole("status")).toHaveText("Fornecedor salvo.");
    await page.goto(`/admin/produtos/${productId}`);
    const inactive = terms.getByRole("combobox", { name: "Fornecedor" }).locator(`option[value="${supplierId}"]`);
    await expect(inactive).toHaveText(name + " (inativo)");
    await expect(inactive).toBeDisabled();

    await terms.getByRole("button", { name: "Retirar vínculo" }).click();
    await expect(page.getByText("Cadastre um fornecedor ativo para vincular este produto.")).toBeVisible();
    expect((await db.from("product_suppliers").select("product_id").eq("product_id", productId).maybeSingle()).data).toBeNull();
  } finally {
    await db.from("products").delete().eq("slug", slug);
    await db.from("suppliers").update({ active: false }).eq("name", name);
    await db.auth.admin.deleteUser(adminId);
  }
});
