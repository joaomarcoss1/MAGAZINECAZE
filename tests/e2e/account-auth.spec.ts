import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("link por e-mail autentica e a recuperação troca a senha após confirmação", async ({ page, request, baseURL }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const email = "conta-e2e-" + randomUUID() + "@example.com";
  const password = "senha-antiga-teste-123";
  const newPassword = "senha-nova-teste-456";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const path = (type: string, token: string) => "/auth/email?" + new URLSearchParams({ type, token_hash: token });

  try {
    const magic = await db.auth.admin.generateLink({ type: "magiclink", email });
    expect(magic.error).toBeNull();
    const token = magic.data!.properties!.hashed_token;
    const login = path("email", token);
    expect((await request.get(login)).ok()).toBe(true);
    expect((await request.get("/conta", { maxRedirects: 0 })).status()).toBe(307);
    expect((await request.post("/auth/email/confirmar", {
      headers: { Origin: "https://example.com" }, form: { type: "email", token_hash: token },
    })).status()).toBe(403);
    await page.goto(login);
    const confirmed = page.waitForResponse((response) => response.url().endsWith("/auth/email/confirmar"));
    await page.getByRole("button", { name: "Entrar na minha conta" }).click();
    expect((await confirmed).status()).toBe(303);
    await expect(page).toHaveURL(/\/conta$/);

    await page.goto("/redefinir-senha");
    await expect(page.getByLabel("Nova senha", { exact: true })).toHaveCount(0);

    const recovery = await db.auth.admin.generateLink({ type: "recovery", email });
    expect(recovery.error).toBeNull();
    await page.goto(path("recovery", recovery.data!.properties!.hashed_token));
    await page.getByRole("button", { name: "Continuar para redefinir senha" }).click();
    await expect(page).toHaveURL(/\/redefinir-senha$/);
    await page.getByLabel("Nova senha", { exact: true }).fill(newPassword);
    await page.getByLabel("Confirmar nova senha").fill(newPassword);
    await page.getByRole("button", { name: "Salvar nova senha" }).click();
    await expect(page.getByRole("status")).toContainText("Senha alterada");

    const loginWithPassword = (secret: string) => request.post("/api/auth/session", {
      data: { mode: "entrar", email, password: secret },
    });
    expect((await loginWithPassword(password)).status()).toBe(401);
    expect((await loginWithPassword(newPassword)).status()).toBe(200);
    const replay = await request.post("/auth/email/confirmar", {
      headers: { Origin: baseURL! }, form: { type: "email", token_hash: token }, maxRedirects: 0,
    });
    expect(replay.headers().location).toContain("/entrar?erro=link");
  } finally {
    await db.auth.admin.deleteUser(user.data.user!.id);
  }
});
