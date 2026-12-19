import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("lista de desejos fica vinculada à conta e permite remover produtos", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const email = "desejos-" + randomUUID() + "@example.com";
  const password = "senha-desejos-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();

  try {
    const product = await db.from("products").select("id,title").eq("slug", "enem-completo-2027").single();
    expect(product.error).toBeNull();
    const path = "/produto/enem-completo-2027";
    await page.goto(path);
    await page.getByRole("button", { name: "Salvar na lista de desejos" }).click();
    await expect(page).toHaveURL(/\/entrar\?next=/);

    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    await page.goto(path);
    await page.getByRole("button", { name: "Salvar na lista de desejos" }).click();
    await expect(page.getByRole("button", { name: "Remover da lista de desejos" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Remover da lista de desejos" })).toBeVisible();

    const exported = await page.request.get("/api/conta/dados");
    expect((await exported.json()).wishlist).toEqual([expect.objectContaining({ product_id: product.data!.id })]);

    await page.goto("/conta/desejos");
    await expect(page.getByRole("heading", { name: product.data!.title })).toBeVisible();
    await page.getByRole("button", { name: "Remover da lista de desejos" }).click();
    await expect(page.getByRole("heading", { name: product.data!.title })).toHaveCount(0);
  } finally {
    await db.auth.admin.deleteUser(user.data.user!.id);
  }
});
