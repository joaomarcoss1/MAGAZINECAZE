import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("titular exporta seus dados e exclusão revisada preserva o valor do pedido", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const suffix = randomUUID().slice(0, 12);
  const emails = ["titular-", "outro-", "admin-"].map((prefix) => prefix + suffix + "@example.com");
  const password = "senha-titular-teste-123";
  const users = await Promise.all(emails.map((email) => db.auth.admin.createUser({ email, password, email_confirm: true })));
  expect(users.map((row) => row.error)).toEqual([null, null, null]);
  const [owner, other, reviewer] = users.map((row) => row.data.user!.id);
  const number = "DADOS-" + suffix;
  const numbers = [number, number + "-2"];
  const login = async (email: string) => {
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
  };
  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", reviewer)).error).toBeNull();
    const orders = await db.from("orders").insert([owner, other].map((user_id, i) => ({
      user_id, number: numbers[i], status: "paid", subtotal_cents: 5000, total_cents: 5000,
      payment_method: "pix", payment_data: { externalToken: "não exportar" },
      customer: { email: emails[i], name: "Pessoa de teste", phone: "85912345678", cpf: "52998224725" },
    }))).select("id,number");
    expect(orders.error).toBeNull();
    const id = orders.data!.find((row) => row.number === number)!.id;

    expect((await request.get("/api/conta/dados")).status()).toBe(401);
    await login(emails[0]);
    await page.goto("/conta/dados");
    const exported = await page.request.get("/api/conta/dados");
    expect(exported.ok()).toBe(true);
    const payload = await exported.json();
    expect(payload.orders.map((row: { number: string }) => row.number)).toEqual([number]);
    expect(JSON.stringify(payload)).not.toContain("externalToken");
    expect(exported.headers()["cache-control"]).toContain("no-store");

    await page.getByLabel("Quero solicitar a exclusão da minha conta.").check();
    await page.getByRole("button", { name: "Solicitar exclusão" }).click();
    await expect(page.getByText("Sua solicitação está em análise.")).toBeVisible();
    const protocol = await db.from("privacy_requests").select("id").eq("user_id", owner).single();
    expect(protocol.error).toBeNull();
    expect((await db.rpc("prepare_privacy_deletion", { p_request: protocol.data!.id, p_reviewer: owner })).data).toBe("denied");

    await login(emails[2]);
    await page.goto("/admin/privacidade");
    const card = page.locator("section").filter({ hasText: emails[0] });
    await card.getByLabel("Revisei a retenção obrigatória e autorizo a exclusão.").check();
    await card.getByRole("button", { name: "Concluir exclusão" }).click();
    await expect(card).toHaveCount(0);

    const historical = await db.from("orders").select("user_id,customer,total_cents,payment_data").eq("id", id).single();
    expect(historical.data).toMatchObject({ user_id: null, customer: { email: "", cpf: "" }, total_cents: 5000, payment_data: null });
    expect((await db.auth.admin.getUserById(owner)).data.user).toBeNull();
    expect((await db.from("orders").select("user_id").eq("number", numbers[1]).single()).data?.user_id).toBe(other);
  } finally {
    await db.from("orders").delete().in("number", numbers);
    for (const user of [owner, other, reviewer]) await db.auth.admin.deleteUser(user);
  }
});
