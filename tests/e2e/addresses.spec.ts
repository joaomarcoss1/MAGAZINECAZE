import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("endereço salvo é privado, editável e preenche a entrega", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const slug = "endereco-e2e-" + randomUUID();
  const email = slug + "@example.com";
  const password = "senha-endereco-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const second = await db.auth.admin.createUser({ email: "outro-" + email, password, email_confirm: true });

  try {
    expect(second.error).toBeNull();
    const product = await db.from("products").insert({
      slug, title: "Produto para entrega de teste", type: "fisico", category_slug: "achadinhos", stock: 1, price_cents: 5000,
    });
    expect(product.error).toBeNull();
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    await page.goto("/conta/enderecos");
    await page.getByLabel("Nome do endereço").fill("Casa de teste");
    await page.getByLabel("CEP", { exact: true }).fill("60160-100");
    await page.getByLabel("Rua").fill("Rua de Teste");
    await page.getByLabel("Número").fill("12");
    await page.getByLabel("Bairro").fill("Centro");
    await page.getByLabel("Cidade").fill("Fortaleza");
    await page.getByLabel("UF").fill("ce");
    await page.getByRole("button", { name: "Salvar endereço" }).click();

    const saved = page.locator("details").filter({ hasText: "Casa de teste" });
    await saved.locator("summary").click();
    await saved.getByLabel("Número").fill("15");
    await saved.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(saved.locator("summary")).toContainText("Rua de Teste, 15");

    const other = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    expect((await other.auth.signInWithPassword({ email: "outro-" + email, password })).error).toBeNull();
    const hidden = await other.from("customer_addresses").select("id,label");
    expect(hidden.error).toBeNull();
    expect(hidden.data).toEqual([]);
    const anonymous = await request.get("/api/checkout/perfil");
    expect(await anonymous.json()).toBeNull();
    const privacy = await page.request.get("/api/conta/dados");
    expect((await privacy.json()).saved_addresses).toMatchObject([{ label: "Casa de teste", number: "15" }]);

    await page.goto("/produto/" + slug);
    await page.getByRole("button", { name: "Comprar agora" }).first().click();
    await page.getByLabel("Preencher com endereço salvo").selectOption({ label: "Casa de teste" });
    await expect(page.getByLabel("Rua")).toHaveValue("Rua de Teste");
    await expect(page.getByLabel("Número")).toHaveValue("15");

    await page.goto("/conta/enderecos");
    await saved.locator("summary").click();
    await saved.getByRole("button", { name: "Excluir endereço" }).click();
    await expect(saved).toHaveCount(0);
  } finally {
    await db.from("products").delete().eq("slug", slug);
    await db.auth.admin.deleteUser(user.data.user!.id);
    if (second.data.user) await db.auth.admin.deleteUser(second.data.user.id);
  }
});
