import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("aluno vê aulas publicadas, conclui uma aula e perde acesso após reembolso", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID();
  const renewalKey = randomUUID();
  let productId: string | undefined;
  const slug = "curso-e2e-" + key;
  const email = slug + "@example.com";
  const password = "senha-curso-teste-123";
  const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(user.error).toBeNull();
  try {
    const product = await db.from("products").insert({ slug, title: "Curso de teste", type: "curso",
      category_slug: "profissionalizantes", price_cents: 5000, access_days: 2, renewal_percent: 15 }).select("id").single();
    expect(product.error).toBeNull();
    const id = product.data!.id;
    productId = id;
    const generated = await db.from("coupons").select("code").eq("product_id", id).eq("renewal_only", true).single();
    expect(generated.error).toBeNull();
    const coupon = generated.data!.code;
    const customer = { name: "Aluno de Teste", email, cpf: "52998224725", phone: "85912345678" };
    const purchase = { items: [{ id, quantity: 1 }], method: "pix", customer };
    const parent = await db.from("course_modules").insert({ product_id: id, product_type: "curso", title: "Introdução", position: 1 }).select("id").single();
    expect(parent.error).toBeNull();
    const lessons = await db.from("course_lessons").insert([
      { module_id: parent.data!.id, title: "Primeira aula", body: "Conteúdo exclusivo da aula.", position: 1, published: true },
      { module_id: parent.data!.id, title: "Aula em revisão", body: "Conteúdo privado em revisão.", position: 2, published: false },
    ]);
    expect(lessons.error).toBeNull();
    expect((await db.from("course_certificate_settings").insert({ product_id: id, workload_hours: 12, issuer: "Emissor de teste" })).error).toBeNull();
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    const sale = await page.request.post("/api/checkout", {
      headers: { "Idempotency-Key": key },
      data: purchase,
    });
    expect(sale.ok()).toBe(true);
    const { orderId } = await sale.json();
    const path = "/conta/cursos/" + id + "?pedido=" + orderId;
    expect((await page.request.get(path)).status()).toBe(404);
    expect((await request.get(path, { maxRedirects: 0 })).status()).toBe(307);
    expect((await db.from("products").update({ access_days: 10 }).eq("id", id)).error).toBeNull();
    expect((await page.request.post(`/api/pedidos/${orderId}/simular`)).ok()).toBe(true);
    const access = await db.from("entitlements").select("id,expires_at").eq("order_id", orderId).single();
    const paidAt = await db.from("orders").select("paid_at").eq("id", orderId).single();
    expect(Date.parse(access.data!.expires_at) - Date.parse(paidAt.data!.paid_at)).toBe(2 * 86_400_000);
    expect((await db.rpc("queue_access_expiry_notices")).error).toBeNull();
    expect((await db.rpc("queue_access_expiry_notices")).error).toBeNull();
    const notices = await db.from("order_notifications").select("event").eq("order_id", orderId).like("event", "access_%");
    expect(notices.data).toEqual([{ event: "access_" + access.data!.id }]);

    await page.goto("/conta");
    await expect(page.getByText(coupon)).toHaveCount(0);
    const early = await page.request.post("/api/checkout", {
      headers: { "Idempotency-Key": randomUUID() }, data: { ...purchase, coupon },
    });
    expect(early.status()).toBe(409);
    await page.getByRole("link", { name: "Acessar", exact: true }).click();
    await expect(page.getByText("Conteúdo exclusivo da aula.")).toBeVisible();
    await expect(page.getByText("Aula em revisão")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Emitir certificado" })).toHaveCount(0);
    await page.getByRole("button", { name: "Marcar aula como concluída" }).click();
    await expect(page.getByText("1 de 1 aulas concluídas")).toBeVisible();

    await page.getByRole("button", { name: "Emitir certificado" }).click();
    const certificate = page.getByRole("link", { name: "Baixar certificado em PDF" });
    const certificateUrl = (await certificate.getAttribute("href"))!;
    expect((await request.get(certificateUrl)).status()).toBe(401);
    const pdf = await page.request.get(certificateUrl);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

    expect((await db.from("entitlements").update({ expires_at: new Date(Date.now() - 60_000).toISOString() })
      .eq("order_id", orderId)).error).toBeNull();
    expect((await page.request.get(path)).status()).toBe(404);
    expect((await page.request.get(`/api/download/${id}?pedido=${orderId}`)).status()).toBe(403);
    expect((await page.request.get(certificateUrl)).ok()).toBe(true);
    await page.goto("/conta");
    await expect(page.getByRole("link", { name: "Renovar acesso" })).toBeVisible();
    await expect(page.getByText(coupon)).toBeVisible();
    const guest = await request.post("/api/checkout", {
      headers: { "Idempotency-Key": randomUUID() }, data: { ...purchase, coupon },
    });
    expect(guest.status()).toBe(409);
    const renewal = await page.request.post("/api/checkout", {
      headers: { "Idempotency-Key": renewalKey }, data: { ...purchase, coupon },
    });
    expect(renewal.ok()).toBe(true);
    const renewalId = (await renewal.json()).orderId;
    expect((await db.from("orders").select("discount_cents,coupon_code").eq("id", renewalId).single()).data)
      .toEqual({ discount_cents: 1000, coupon_code: coupon });
    const payment = await db.from("orders").select("payment_id").eq("id", orderId).single();
    expect((await db.rpc("close_checkout_order", { p_order: orderId, p_status: "refunded", p_payment: payment.data!.payment_id })).data).toBe(true);
    expect((await page.request.get(path)).status()).toBe(404);
    expect((await page.request.get(certificateUrl)).status()).toBe(404);
  } finally {
    await db.from("orders").delete().in("checkout_key", [key, renewalKey]);
    if (productId) await db.from("coupons").delete().eq("product_id", productId);
    await db.from("products").delete().eq("slug", slug);
    await db.auth.admin.deleteUser(user.data.user!.id);
  }
});
