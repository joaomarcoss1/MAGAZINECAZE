import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("histórico registra a ação do admin e restringe a leitura", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID().slice(0, 8);
  const email = "auditoria-" + key + "@example.com";
  const name = "Equipe de Catálogo " + key;
  const password = "senha-auditoria-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const userId = user.data.user!.id;
  const slug = "auditoria-" + key;
  const ruleName = "Frete de auditoria " + key;
  try {
    const client = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    expect((await client.auth.signInWithPassword({ email, password })).error).toBeNull();
    const created = await db.from("products").insert({
      slug, title: "Auditoria " + key, type: "ebook", category_slug: "ebooks", price_cents: 1000,
    }).select("id").single();
    expect(created.error).toBeNull();
    const id = created.data!.id;
    expect((await client.from("audit_log").select("id").eq("entity_id", id)).data).toEqual([]);
    expect((await db.from("profiles").update({ full_name: name, role: "admin" }).eq("id", userId)).error).toBeNull();
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).ok()).toBe(true);

    await page.goto("/admin/produtos?q=" + key);
    await page.getByRole("button", { name: "Selecionar página" }).click();
    await page.getByLabel("Novo preço base (R$)").fill("19,90");
    await page.getByRole("button", { name: "Aplicar aos selecionados" }).click();
    await expect(page.getByText("1 produto atualizado.")).toBeVisible();

    const changes = await client.from("audit_log").select("actor_id,changed_fields")
      .eq("entity_id", id).eq("operation", "UPDATE");
    expect(changes.error).toBeNull();
    expect(changes.data).toEqual([{ actor_id: userId, changed_fields: ["price_cents"] }]);
    expect((await client.from("audit_log").delete().eq("entity_id", id)).error).not.toBeNull();
    await page.goto("/admin/produtos/" + id + "/historico");
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByText("Preço base", { exact: true })).toBeVisible();

    await page.goto("/admin/frete");
    const rule = page.getByRole("form", { name: "Nova regra" });
    await rule.getByLabel("Nome da regra").fill(ruleName);
    await rule.getByLabel("Valor mínimo (R$)").fill("100,00");
    await rule.getByLabel("CEP inicial").fill("10000000");
    await rule.getByLabel("CEP final").fill("10000099");
    await rule.getByRole("checkbox", { name: "Regra ativa" }).uncheck();
    await rule.getByRole("button", { name: "Criar regra" }).click();
    await expect(rule.getByText("Regra salva.")).toBeVisible();
    const savedRule = await db.from("free_shipping_rules").select("id").eq("name", ruleName).single();
    expect(savedRule.error).toBeNull();
    const record = await client.from("audit_log").select("actor_id,operation,changed_fields")
      .eq("entity", "free_shipping_rules").eq("entity_id", savedRule.data!.id).single();
    expect(record.error).toBeNull();
    expect(record.data).toEqual({ actor_id: userId, operation: "INSERT", changed_fields: ["cep_end", "cep_start", "enabled", "minimum_cents", "name"] });
  } finally {
    await db.from("free_shipping_rules").delete().eq("name", ruleName);
    await db.from("products").delete().eq("slug", slug);
    await db.auth.admin.deleteUser(userId);
  }
});
