import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { parse } from "csv-parse/sync";

test("catálogo fiscal exporta SKUs apenas para a equipe autorizada", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID();
  const slug = "catalogo-fiscal-" + key;
  const email = slug + "@example.com";
  const password = "senha-catalogo-fiscal-123";
  const endpoint = "/api/admin/fiscal/catalogo";
  const { data: account, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(error).toBeNull();
  const userId = account.user!.id;

  try {
    expect((await request.get(endpoint)).status()).toBe(403);
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    expect((await page.request.get(endpoint)).status()).toBe(403);
    expect((await db.from("profiles").update({ role: "financeiro" }).eq("id", userId)).error).toBeNull();

    const baseSku = "000" + key;
    const variantSku = "=" + key;
    const product = await db.from("products").insert({
      slug, title: "Produto para conferência fiscal", type: "fisico", category_slug: "achadinhos",
      price_cents: 5000, sku: baseSku, ncm: "00000000",
    }).select("id").single();
    expect(product.error).toBeNull();
    expect((await db.from("product_variants").insert({
      product_id: product.data!.id, sku: variantSku, options: { cor: 'Azul; "claro"' }, price_cents: 5000, stock: 1,
    })).error).toBeNull();

    const reply = await page.request.get(endpoint);
    expect(reply.status()).toBe(200);
    expect(reply.headers()["cache-control"]).toContain("no-store");
    expect(reply.headers()["content-disposition"]).toContain("catalogo-revisao-fiscal.csv");
    const rows = parse(await reply.text(), { bom: true, columns: true, delimiter: ";" }) as Record<string, string>[];
    const items = rows.filter((row) => row.Slug === slug);
    expect(items).toHaveLength(2);
    const [base, variant] = items;
    expect(base).toMatchObject({ "SKU produto": baseSku, "SKU variação": "", "NCM cadastrado": "00000000",
      "Modelo fiscal": "", "NCM revisado": "", CFOP: "", "Código de serviço": "" });
    expect(variant).toMatchObject({ "SKU produto": baseSku, "SKU variação": "'" + variantSku, Opções: 'cor: Azul; "claro"' });
  } finally {
    await db.from("products").delete().eq("slug", slug);
    await db.auth.admin.deleteUser(userId);
  }
});
