import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("titular solicita devolução e o painel registra postagem e recebimento", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const suffix = randomUUID();
  const password = "senha-devolucao-teste-123";
  const emails = ["cliente-" + suffix + "@example.com", "admin-" + suffix + "@example.com"];
  const users = await Promise.all(emails.map((email) => db.auth.admin.createUser({ email, password, email_confirm: true })));
  expect(users.map((result) => result.error)).toEqual([null, null]);
  const [customerId, adminId] = users.map((result) => result.data.user!.id);
  const number = "DEV-" + suffix.slice(0, 12);
  const slug = "produto-" + suffix;
  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", adminId)).error).toBeNull();
    const product = await db.from("products").insert({
      title: "Produto para devolução", slug, type: "fisico", category_slug: "achadinhos", stock: 1, price_cents: 5000,
    }).select("id").single();
    expect(product.error).toBeNull();
    const order = await db.from("orders").insert({
      user_id: customerId, number, status: "paid", fulfillment_status: "delivered", payment_method: "pix",
      subtotal_cents: 5000, total_cents: 5000, payment_id: "12345",
      customer: { name: "Cliente de Teste", email: emails[0], cpf: "52998224725", phone: "85912345678" },
    }).select("id").single();
    expect(order.error).toBeNull();
    const id = order.data!.id;
    expect((await db.from("order_items").insert({
      order_id: id, product_id: product.data!.id, slug, title: "Produto para devolução", type: "fisico", quantity: 1, unit_price_cents: 5000,
    })).error).toBeNull();
    expect((await db.from("order_events").insert({
      order_id: id, status: "delivered", occurred_at: new Date(Date.now() - 8 * 86_400_000).toISOString(),
    })).error).toBeNull();
    const open = (user: string, email: string) => db.rpc("request_order_return", {
      p_order: id, p_user: user, p_email: email, p_kind: "return", p_reason: "Motivo para teste",
    });
    expect((await open(customerId, emails[0])).data).toBe(false);
    expect((await db.from("order_events").update({ occurred_at: new Date().toISOString() }).eq("order_id", id)).error).toBeNull();
    expect((await open(adminId, emails[1])).data).toBe(false);

    const login = async (email: string) => {
      expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    };
    await login(emails[0]);
    await page.goto("/conta");
    await page.getByRole("link", { name: "Trocas e devoluções" }).click();
    await page.getByLabel("Detalhes da solicitação").fill("Quero devolver os produtos físicos.");
    await page.getByRole("button", { name: "Registrar solicitação" }).click();
    await expect(page.getByText("Devolução · Em análise")).toBeVisible();
    expect((await open(customerId, emails[0])).data).toBe(false);

    await login(emails[1]);
    await page.goto("/admin/devolucoes");
    const card = page.locator("li").filter({ hasText: number });
    await expect(card.getByText("Em análise", { exact: false })).toBeVisible();
    await expect(card.getByText("Reembolsar", { exact: true })).toHaveCount(0);
    await card.getByLabel("Código de postagem da devolução").fill("REVERSA123BR");
    await card.getByRole("button", { name: "Disponibilizar código" }).click();
    await expect(card.getByText(/Postagem autorizada/)).toBeVisible();

    await login(emails[0]);
    await page.goto(`/conta/devolucoes/${id}`);
    await expect(page.getByText("REVERSA123BR", { exact: true })).toBeVisible();
    await login(emails[1]);
    await page.goto("/admin/devolucoes");
    await card.getByRole("button", { name: "Confirmar recebimento" }).click();
    await expect(card.getByText("Reembolsar", { exact: true })).toBeVisible();
    expect((await db.from("orders").select("fulfillment_status,status").eq("id", id).single()).data)
      .toEqual({ fulfillment_status: "returned", status: "paid" });
  } finally {
    await db.from("orders").delete().eq("number", number);
    await db.from("products").delete().eq("slug", slug);
    await db.auth.admin.deleteUser(customerId);
    await db.auth.admin.deleteUser(adminId);
  }
});

test("cliente solicita cancelamento sem justificar e o administrador confirma no painel", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const suffix = randomUUID();
  const password = "senha-cancelamento-teste-123";
  const emails = ["cancel-" + suffix + "@example.com", "admin-cancel-" + suffix + "@example.com"];
  const users = await Promise.all(emails.map((email) => db.auth.admin.createUser({ email, password, email_confirm: true })));
  expect(users.map((result) => result.error)).toEqual([null, null]);
  const [customerId, adminId] = users.map((result) => result.data.user!.id);
  const number = "CAN-" + suffix.slice(0, 12);
  const login = async (email: string) => {
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
  };
  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", adminId)).error).toBeNull();
    expect((await db.from("orders").insert({
      user_id: customerId, number, status: "paid", payment_method: "pix", payment_id: "12345",
      subtotal_cents: 5000, total_cents: 5000,
      customer: { name: "Cliente de Teste", email: emails[0], cpf: "52998224725", phone: "85912345678" },
    })).error).toBeNull();

    await login(emails[0]);
    await page.goto("/conta");
    await page.getByRole("link", { name: "Cancelar ou acompanhar solicitação" }).click();
    await page.getByRole("button", { name: "Solicitar cancelamento" }).click();
    await expect(page.getByText("Cancelamento · Em análise")).toBeVisible();
    await expect(page.getByText(/Protocolo/)).toBeVisible();

    await login(emails[1]);
    await page.goto("/admin/devolucoes");
    const card = page.locator("li").filter({ hasText: number });
    await expect(card.getByText("Reembolsar", { exact: true })).toHaveCount(0);
    await card.getByRole("button", { name: "Aprovar cancelamento" }).click();
    await expect(card.getByText("Reembolsar", { exact: true })).toBeVisible();
  } finally {
    await db.from("orders").delete().eq("number", number);
    await db.auth.admin.deleteUser(customerId);
    await db.auth.admin.deleteUser(adminId);
  }
});
