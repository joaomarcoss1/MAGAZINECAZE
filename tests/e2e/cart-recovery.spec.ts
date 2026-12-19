import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("lembrete do carrinho exige aceite e permite descadastro sem login", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const email = "lembrete-" + randomUUID() + "@example.com";
  const password = "senha-carrinho-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const id = user.data.user!.id;
  const later = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

  try {
    const product = await db.from("products").select("id").eq("slug", "enem-completo-2027").single();
    expect(product.error).toBeNull();
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    const items = [{ id: product.data!.id, quantity: 1 }];
    const cart = () => db.from("customer_carts").select("recovery_revision").eq("user_id", id).single();
    expect((await page.request.put("/api/carrinho", { data: items })).status()).toBe(204);
    const original = (await cart()).data!.recovery_revision;

    const recipients = (hours: number) => db.rpc("cart_recovery_recipients", { p_now: later(hours), p_user: id });
    expect((await recipients(2)).data).toEqual([]);
    await page.goto("/conta/dados");
    const consent = page.getByRole("checkbox", { name: /Receber por e-mail até dois lembretes/ });
    await expect(consent).not.toBeChecked();
    await consent.check();
    await page.getByRole("button", { name: "Salvar lembretes" }).click();
    await expect(page.getByText("Lembretes por e-mail ativados.")).toBeVisible();
    expect((await recipients(0.5)).data).toEqual([]);
    expect((await page.request.put("/api/carrinho", { data: items })).status()).toBe(204);
    expect((await cart()).data!.recovery_revision).toBe(original);

    const claim = (hours: number) => db.rpc("claim_cart_recovery_emails", { p_now: later(hours) });
    const first = await claim(2);
    expect(first.error).toBeNull();
    const jobs = first.data!.filter((row: { user_id: string }) => row.user_id === id);
    expect(jobs).toEqual([expect.objectContaining({ stage: 1 })]);
    const retry = await claim(2);
    expect(retry.data?.some((row: { user_id: string }) => row.user_id === id)).toBe(false);
    expect((await db.from("cart_recovery_jobs").update({ processed_at: new Date().toISOString() }).eq("id", jobs[0].id)).error).toBeNull();
    const second = await claim(25);
    expect(second.error).toBeNull();
    expect(second.data!.filter((row: { user_id: string }) => row.user_id === id)).toEqual([expect.objectContaining({ stage: 24 })]);

    const eligible = await recipients(25);
    const token = eligible.data![0].email_token;
    expect((await request.get("/lembretes/" + token)).ok()).toBe(true);
    expect((await recipients(25)).data).toHaveLength(1);
    const stop = await request.post("/api/lembretes/cancelar/" + token, { form: { "List-Unsubscribe": "One-Click" } });
    expect(stop.status()).toBe(204);
    expect((await recipients(25)).data).toEqual([]);
    const exported = await page.request.get("/api/conta/dados");
    expect((await exported.json()).cart_reminder).toMatchObject({ email, email_enabled: false });
  } finally {
    await db.auth.admin.deleteUser(id);
  }
});

test("WhatsApp exige aceite separado para o número usado na compra paga", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID();
  const email = "whatsapp-" + key + "@example.com";
  const password = "senha-lembrete-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  const id = user.data.user!.id;
  try {
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    await page.goto("/conta/dados");
    const consent = page.getByRole("checkbox", { name: /Receber por WhatsApp até dois lembretes/ });
    await expect(consent).toBeDisabled();

    const paid = await db.from("orders").insert({
      number: "WHATS-" + key, user_id: id, status: "paid", subtotal_cents: 1000, total_cents: 1000, payment_method: "pix",
      created_at: new Date(Date.now() - 86_400_000).toISOString(),
      customer: { name: "Cliente WhatsApp", email, phone: "85912345678", whatsappConsent: true },
    });
    expect(paid.error).toBeNull();
    const product = await db.from("products").select("id").eq("slug", "enem-completo-2027").single();
    expect((await page.request.put("/api/carrinho", { data: [{ id: product.data!.id, quantity: 1 }] })).status()).toBe(204);

    await page.reload();
    await expect(consent).toBeEnabled();
    await expect(page.getByText(/Número terminado em 5678/)).toBeVisible();
    await expect(consent).not.toBeChecked();
    await consent.check();
    await page.getByRole("button", { name: "Salvar WhatsApp" }).click();
    await expect(page.getByText("Lembretes por WhatsApp ativados.")).toBeVisible();

    const future = new Date(Date.now() + 2 * 3_600_000).toISOString();
    const contacts = () => db.rpc("cart_recovery_contacts", { p_email: true, p_whatsapp: true, p_now: future, p_user: id });
    const result = await contacts();
    expect(result.error).toBeNull();
    expect(result.data).toEqual([expect.objectContaining({ channel: "whatsapp", contact: "85912345678", stage: 1 })]);

    const token = result.data![0].token;
    const wrongChannel = await request.post("/api/lembretes/cancelar/" + token, { form: { "List-Unsubscribe": "One-Click" } });
    expect(wrongChannel.status()).toBe(204);
    expect((await contacts()).data).toHaveLength(1);
    const cancelled = await request.post("/api/lembretes/cancelar/" + token + "?canal=whatsapp", {
      form: { confirm: "yes" }, maxRedirects: 0,
    });
    expect(cancelled.status()).toBe(303);
    expect((await contacts()).data).toEqual([]);
  } finally {
    await db.from("orders").delete().eq("number", "WHATS-" + key);
    await db.auth.admin.deleteUser(id);
  }
});
