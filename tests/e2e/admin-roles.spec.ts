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
