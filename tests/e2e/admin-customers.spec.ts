import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("admin consulta pedidos do cliente e registra nota interna", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID().slice(0, 8);
  const email = "cliente-" + key + "@example.com";
  const adminEmail = "cadastros-" + key + "@example.com";
  const password = "senha-clientes-teste-123";
  const customer = await db.auth.admin.createUser({ email, password, email_confirm: true });
  const admin = await db.auth.admin.createUser({ email: adminEmail, password, email_confirm: true });
  expect(customer.error).toBeNull();
  expect(admin.error).toBeNull();
  const id = customer.data.user!.id;
  const adminId = admin.data.user!.id;
  const number = "CADASTRO-" + key;
  const unrelated = "OUTRO-" + key;
  try {
    expect((await db.from("profiles").update({ full_name: "Cliente " + key }).eq("id", id)).error).toBeNull();
    expect((await db.from("profiles").update({ role: "admin", full_name: "Suporte " + key }).eq("id", adminId)).error).toBeNull();
    const common = { customer: { name: "Comprador teste", email }, subtotal_cents: 1800, total_cents: 1800, payment_method: "pix" };
    expect((await db.from("orders").insert([
      { ...common, number, user_id: id }, { ...common, number: unrelated, user_id: adminId },
    ])).error).toBeNull();
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email: adminEmail, password } })).ok()).toBe(true);
    await page.goto("/admin/clientes");
    await page.getByRole("link", { name: new RegExp(email) }).click();
    await expect(page.getByRole("heading", { name: "Cliente " + key })).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(number) })).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(unrelated) })).toHaveCount(0);
    const note = "Atendimento interno " + key;
    await page.getByLabel("Nova nota interna").fill(note);
    await page.getByRole("button", { name: "Registrar nota" }).click();
    await expect(page.getByText(note, { exact: true })).toBeVisible();
    await expect(page.getByText("Nota registrada.")).toBeVisible();
    const client = createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    expect((await client.auth.signInWithPassword({ email, password })).error).toBeNull();
    expect((await client.from("customer_admin_notes").select("body").eq("customer_id", id)).data).toEqual([]);
    expect((await client.rpc("add_admin_customer_note", { p_customer: id, p_body: "Nota de cliente" })).error).not.toBeNull();
  } finally {
    await db.from("orders").delete().in("number", [number, unrelated]);
    await db.auth.admin.deleteUser(id);
    await db.auth.admin.deleteUser(adminId);
  }
});
