import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("avaliação paga só aparece após moderação e atualiza a nota do catálogo", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID();
  const slug = "avaliacao-e2e-" + key;
  const email = slug + "@example.com";
  const password = "senha-avaliacao-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  const staff = await db.auth.admin.createUser({ email: "admin-" + email, password, email_confirm: true });
  const signIn = (account: string) => page.request.post("/api/auth/session", { data: { mode: "entrar", email: account, password } });

  try {
    expect(user.error ?? staff.error).toBeNull();
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", staff.data.user!.id)).error).toBeNull();
    const product = await db.from("products").insert({
      slug, title: "Produto para avaliação", type: "curso", category_slug: "profissionalizantes", price_cents: 5000,
    }).select("id").single();
    expect(product.error).toBeNull();
    const id = product.data!.id;
    expect((await signIn(email)).status()).toBe(200);
    await page.goto("/conta/avaliar/" + id);
    await expect(page.getByText(/compra paga deste produto/)).toBeVisible();
    expect((await db.rpc("submit_product_review", { p_user: user.data.user!.id, p_product: id, p_score: 4, p_body: "Sem pedido pago" })).data).toBe(false);

    const purchase = await page.request.post("/api/checkout", {
      headers: { "Idempotency-Key": key },
      data: {
        items: [{ id, quantity: 1 }], method: "pix",
        customer: { name: "Cliente de Teste", email, cpf: "52998224725", phone: "85912345678" },
      },
    });
    expect(purchase.ok()).toBe(true);
    const recent = () => db.rpc("product_recent_purchases", { p_product: id });
    expect((await recent()).data).toBe(0);
    const productPath = "/produto/" + slug;
    expect((await request.get(productPath)).ok()).toBe(true);
    const { orderId } = await purchase.json();
    expect((await page.request.post("/api/pedidos/" + orderId + "/simular")).ok()).toBe(true);
    expect((await recent()).data).toBe(1);
    const review = "Comentário de comprador verificado.";
    await page.goto("/conta/avaliar/" + id);
    await page.getByLabel("Nota", { exact: true }).selectOption("4");
    await page.getByLabel("Comentário").fill(review);
    await page.getByRole("button", { name: "Enviar avaliação" }).click();
    await expect(page.getByText("Sua avaliação aguarda moderação.")).toBeVisible();
    await page.goto(productPath);
    await expect(page.getByText("Comprado 1 vez nas últimas 24 horas")).toBeVisible();
    expect(await (await request.get(productPath)).text()).not.toContain(review);
    expect((await recent()).data).toBe(1);

    expect((await signIn("admin-" + email)).status()).toBe(200);
    await page.goto("/admin/avaliacoes/" + id);
    await page.getByLabel("Situação").selectOption("approved");
    await page.getByLabel("Resposta da loja").fill("Obrigado pela avaliação.");
    await page.getByRole("button", { name: "Salvar moderação" }).click();
    await expect(page.getByText("Moderação salva.")).toBeVisible();
    expect((await db.from("products").select("rating,reviews_count").eq("id", id).single()).data)
      .toEqual({ rating: 4, reviews_count: 1 });

    await page.goto(productPath);
    await expect(page.getByText(review)).toBeVisible();
    await expect(page.getByText("Obrigado pela avaliação.")).toBeVisible();
    const old = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    expect((await db.from("orders").update({ paid_at: old }).eq("id", orderId)).error).toBeNull();
    expect((await recent()).data).toBe(0);
    expect((await db.from("orders").update({ paid_at: new Date().toISOString() }).eq("id", orderId)).error).toBeNull();
    const charge = await db.from("orders").select("payment_id").eq("id", orderId).single();
    expect(charge.error).toBeNull();
    const refunded = await db.rpc("close_checkout_order", { p_order: orderId, p_status: "refunded", p_payment: charge.data!.payment_id });
    expect(refunded.data).toBe(true);
    expect((await recent()).data).toBe(0);
  } finally {
    await db.from("orders").delete().eq("checkout_key", key);
    await db.from("products").delete().eq("slug", slug);
    if (user.data.user) await db.auth.admin.deleteUser(user.data.user.id);
    if (staff.data.user) await db.auth.admin.deleteUser(staff.data.user.id);
  }
});
