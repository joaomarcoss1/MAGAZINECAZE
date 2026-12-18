import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { readSheet } from "read-excel-file/node";

test("pedido pago cria repasses por item e controla o prazo e a postagem", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const suffix = randomUUID().slice(0, 8);
  const email = "admin-repasse-" + suffix + "@example.com";
  const password = "senha-repasse-teste-123";
  const admin = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(admin.error).toBeNull();
  const adminId = admin.data.user!.id;
  const key = randomUUID();
  const names = ["Fornecedor e-mail " + suffix, "Fornecedor planilha " + suffix];
  const slugs = ["repasse-email-" + suffix, "repasse-planilha-" + suffix];
  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", adminId)).error).toBeNull();
    const suppliers = await db.from("suppliers").insert([
      { name: names[0], dispatch_channel: "email", order_email: "fornecedor@example.com" },
      { name: names[1], dispatch_channel: "spreadsheet" },
    ]).select("id,name");
    const products = await db.from("products").insert(slugs.map((slug) => ({
      slug, title: "Produto de repasse", type: "fisico", category_slug: "achadinhos", price_cents: 4000, stock: 1,
    }))).select("id,slug");
    expect(suppliers.error).toBeNull();
    expect(products.error).toBeNull();
    const ids = slugs.map((slug) => products.data!.find((p) => p.slug === slug)!.id);
    expect((await db.from("product_suppliers").insert(ids.map((product_id, index) => ({
      product_id, supplier_id: suppliers.data!.find((s) => s.name === names[index])!.id,
      supplier_sku: "SUP-" + index, dispatch_days: 0, unit_cost_cents: 2000, target_margin_bps: 1500,
    })))).error).toBeNull();

    const sale = await page.request.post("/api/checkout", {
      headers: { "Idempotency-Key": key },
      data: {
        items: ids.map((id) => ({ id, quantity: 1 })), method: "pix",
        customer: { name: "Cliente de Teste", email: "cliente@example.com", cpf: "52998224725", phone: "85912345678" },
        address: { cep: "60160100", street: "Rua de Teste", number: "1", district: "Centro", city: "Fortaleza", state: "CE" },
      },
    });
    expect(sale.ok()).toBe(true);
    const { orderId } = await sale.json();
    const getItems = () => db.from("supplier_order_items").select("*").eq("order_id", orderId);
    expect((await getItems()).data).toEqual([]);
    expect((await page.request.post(`/api/pedidos/${orderId}/simular`)).ok()).toBe(true);
    const items = (await getItems()).data!;
    expect(items).toHaveLength(2);
    const sheet = items.find((item) => item.channel === "spreadsheet")!;
    const mailed = items.find((item) => item.channel === "email")!;
    expect(mailed.supplier_sku).toBe("SUP-0");

    const claims = await Promise.all([db.rpc("claim_supplier_emails"), db.rpc("claim_supplier_emails")]);
    expect(claims.map((result) => result.error)).toEqual([null, null]);
    expect(claims.flatMap((result) => result.data).filter((item) => item.order_id === orderId)).toHaveLength(1);
    expect((await db.rpc("advance_order_fulfillment", { p_order: orderId, p_status: "separating" })).data).toBe(true);
    expect((await db.rpc("mark_order_shipped", { p_order: orderId, p_tracking: "TESTE123BR" })).data).toBe(false);

    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    await page.goto("/admin/repasses?filtro=atrasos");
    await expect(page.getByText(names[1], { exact: false })).toBeVisible();
    const exportFile = await page.request.get(`/api/admin/repasses/${sheet.order_item_id}/planilha`);
    expect(exportFile.ok()).toBe(true);
    const rows = await readSheet(await exportFile.body(), 1);
    expect(rows[0]).not.toContain("CPF");
    expect(rows[1]).toContain("SUP-1");
    const card = page.locator("li").filter({ hasText: names[1] });
    await card.getByRole("button", { name: "Confirmar repasse" }).click();
    await card.getByLabel("Código de rastreio").fill("TESTE123BR");
    await card.getByRole("button", { name: "Registrar postagem" }).click();
    await expect(card).toHaveCount(0);
    expect((await getItems()).data?.find((item) => item.order_item_id === sheet.order_item_id)).toMatchObject({ status: "shipped", tracking_code: "TESTE123BR" });
  } finally {
    await db.from("orders").delete().eq("checkout_key", key);
    await db.from("products").delete().in("slug", slugs);
    await db.from("suppliers").update({ active: false }).in("name", names);
    await db.auth.admin.deleteUser(adminId);
  }
});
