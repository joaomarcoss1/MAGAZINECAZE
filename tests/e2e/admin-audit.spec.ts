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
  } finally {
    await db.from("products").delete().eq("slug", slug);
    await db.auth.admin.deleteUser(userId);
  }
});
