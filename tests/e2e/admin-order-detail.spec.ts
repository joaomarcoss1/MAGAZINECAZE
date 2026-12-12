import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("detalhe administrativo acompanha pagamento e etapas de envio", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID();
  const email = "detalhe-" + key + "@example.com";
  const password = "senha-detalhe-teste-123";
  const staff = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(staff.error).toBeNull();
  const number = "DETALHE-" + key;
  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", staff.data.user!.id)).error).toBeNull();
    const product = await db.from("products").select("id,slug,title").eq("type", "fisico").limit(1).single();
    expect(product.error).toBeNull();
    const order = await db.from("orders").insert({
      number, customer: { name: "Cliente do detalhe", email }, status: "paid", fulfillment_status: "paid",
      paid_at: new Date().toISOString(), subtotal_cents: 1500, total_cents: 2000, shipping_cents: 500, payment_method: "pix",
    }).select("id").single();
    expect(order.error).toBeNull();
    const id = order.data!.id;
    expect((await db.from("order_items").insert({
      order_id: id, product_id: product.data!.id, slug: product.data!.slug, title: product.data!.title,
      type: "fisico", quantity: 1, unit_price_cents: 1500,
    })).error).toBeNull();
    const path = "/admin/pedidos/" + id;
    expect((await request.get(path, { maxRedirects: 0 })).status()).toBe(307);
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    await page.goto("/admin/pedidos");
    await page.getByRole("link", { name: number, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(path + "$"));
    await expect(page.getByText("Cliente do detalhe")).toBeVisible();
    await expect(page.getByRole("link", { name: "Notas fiscais do pedido" })).toBeVisible();
    const timeline = page.locator("ol");
    await expect(timeline.getByText("Pagamento aprovado", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Iniciar separação" }).click();
    await expect(timeline.getByText("Em separação", { exact: false })).toBeVisible();
    await page.getByLabel("Código de rastreio").fill("TESTE-012345");
    await page.getByRole("button", { name: "Marcar como enviado" }).click();
    await expect(timeline.getByText("Pedido enviado", { exact: false })).toBeVisible();
    await expect(page.getByText("TESTE-012345")).toBeVisible();
    const auditor = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    expect((await auditor.auth.signInWithPassword({ email, password })).error).toBeNull();
    const audits = await auditor.from("audit_log").select("actor_id,changed_fields")
      .eq("entity", "orders").eq("entity_id", id).order("id");
    expect(audits.error).toBeNull();
    expect(audits.data).toEqual([
      { actor_id: staff.data.user!.id, changed_fields: ["fulfillment_status"] },
      { actor_id: staff.data.user!.id, changed_fields: ["fulfillment_status", "tracking_code"] },
    ]);
    await page.goto("/admin/auditoria");
    await expect(page.getByRole("heading", { name: "Auditoria" })).toBeVisible();
  } finally {
    await db.from("orders").delete().eq("number", number);
    await db.auth.admin.deleteUser(staff.data.user!.id);
  }
});

test("reenvio administrativo usa o destinatário do pedido e evita duplicação", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID();
  const email = "admin-reenvio-" + key + "@example.com";
  const buyer = "comprador-" + key + "@example.com";
  const password = "senha-detalhe-teste-123";
  const staff = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(staff.error).toBeNull();
  const number = "REENVIO-" + key;
  try {
    const product = await db.from("products").select("id,slug,title").eq("slug", "enem-completo-2027").single();
    expect(product.error).toBeNull();
    const order = await db.from("orders").insert({
      number, customer: { name: "Comprador de teste", email: buyer }, status: "paid", paid_at: new Date().toISOString(),
      subtotal_cents: 1500, total_cents: 1500, payment_method: "pix",
    }).select("id").single();
    expect(order.error).toBeNull();
    const id = order.data!.id;
    const args = { p_order: id, p_actor: staff.data.user!.id, p_key: key };
    expect((await db.rpc("queue_order_access_resend", args)).data).toBe("denied");
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", staff.data.user!.id)).error).toBeNull();
    expect((await db.rpc("queue_order_access_resend", args)).data).toBe("unavailable");
    expect((await db.from("order_items").insert({
      order_id: id, product_id: product.data!.id, slug: product.data!.slug, title: product.data!.title,
      type: "preparatorio", quantity: 1, unit_price_cents: 1500,
    })).error).toBeNull();
    expect((await db.from("entitlements").insert({ email: buyer, product_id: product.data!.id, order_id: id })).error).toBeNull();
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    await page.goto("/admin/pedidos/" + id);
    await page.getByText("Reenviar instruções de acesso").click();
    await page.getByRole("checkbox", { name: "Enviar para o e-mail registrado no pedido" }).check();
    await page.getByRole("button", { name: "Agendar reenvio" }).click();
    await expect(page.getByText("Reenvio agendado para o e-mail do pedido.")).toBeVisible();
    expect((await db.rpc("queue_order_access_resend", args)).data).toBe("recent");
    const jobs = await db.from("order_notifications").select("requested_by").eq("order_id", id).like("event", "resend_access_%");
    expect(jobs.data).toEqual([{ requested_by: staff.data.user!.id }]);
  } finally {
    await db.from("orders").delete().eq("number", number);
    await db.auth.admin.deleteUser(staff.data.user!.id);
  }
});
