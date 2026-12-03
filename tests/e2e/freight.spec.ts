import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("admin cadastra e desativa uma faixa de frete grátis", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const email = `frete-${randomUUID()}@example.com`;
  const password = "senha-frete-teste-123";
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(error).toBeNull();
  const adminId = data.user!.id;
  const name = "Frete Fortaleza E2E " + randomUUID().slice(0, 8);
  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", adminId)).error).toBeNull();
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    await page.goto("/admin/frete");

    const form = page.getByRole("form", { name: "Nova regra" });
    await form.getByLabel("Nome da regra").fill(name);
    await form.getByLabel("Valor mínimo (R$)").fill("149,90");
    await form.getByLabel("CEP inicial").fill("60000-000");
    await form.getByLabel("CEP final").fill("60999-999");
    await form.getByRole("button", { name: "Criar regra" }).click();

    const edit = page.getByRole("form", { name: "Editar " + name });
    await expect(edit.getByLabel("Regra ativa")).toBeChecked();
    const saved = await db.from("free_shipping_rules").select("cep_start,cep_end,minimum_cents,enabled").eq("name", name).single();
    expect(saved.data).toEqual({ cep_start: "60000000", cep_end: "60999999", minimum_cents: 14990, enabled: true });

    await edit.getByLabel("Regra ativa").uncheck();
    await edit.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(edit.getByRole("status")).toHaveText("Regra salva.");
    await page.reload();
    await expect(page.getByRole("form", { name: "Editar " + name }).getByLabel("Regra ativa")).not.toBeChecked();
  } finally {
    await db.from("free_shipping_rules").update({ enabled: false }).eq("name", name);
    await db.auth.admin.deleteUser(adminId);
  }
});
