import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("painel combina filtros de pedidos e preserva a seleção ao paginar", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const prefix = "FILTRO-" + randomUUID();
  const email = prefix.toLowerCase() + "@example.com";
  const password = "senha-painel-teste-123";
  const staff = await db.auth.admin.createUser({ email, password, email_confirm: true });
  expect(staff.error).toBeNull();
  const numbers = Array.from({ length: 33 }, (_, i) => prefix + "-" + i);

  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", staff.data.user!.id)).error).toBeNull();
    const inserted = await db.from("orders").insert(numbers.map((number, i) => ({
      number, customer: { name: i === 0 ? "+Cliente do filtro" : "Cliente do filtro", email: i === 0 ? "comprador-" + email : email,
        cpf: i === 0 ? "529.982.247-25" : undefined }, subtotal_cents: 1000, total_cents: 1000,
      status: i === 31 ? "pending" : "paid", payment_method: i === 32 ? "card" : "pix",
      created_at: "2021-10-10T12:00:00Z",
    })));
    expect(inserted.error).toBeNull();

    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
    await page.goto("/admin/pedidos");
    await page.getByLabel("Status do pedido").selectOption("paid");
    await page.getByLabel("Método de pagamento").selectOption("pix");
    await page.getByLabel("De (UTC)").fill("2021-10-10");
    await page.getByLabel("Até (UTC)").fill("2021-10-10");
    await page.getByRole("button", { name: "Filtrar pedidos" }).click();

    await expect(page).toHaveURL(/status=paid.*metodo=pix.*inicio=2021-10-10.*fim=2021-10-10/);
    const rows = page.locator("tbody tr");
    await expect(rows).toHaveCount(30);
    const href = await page.getByRole("link", { name: "Exportar resultados em CSV" }).getAttribute("href");
    expect((await request.get(href!)).status()).toBe(403);
    const exported = await page.request.get(href!);
    expect(exported.ok()).toBe(true);
    expect(exported.headers()["content-type"]).toContain("text/csv");
    expect(exported.headers()["cache-control"]).toBe("private, no-store");
    const csv = await exported.text();
    for (const number of numbers.slice(0, 31)) expect(csv).toContain('"' + number + '"');
    for (const number of numbers.slice(31)) expect(csv).not.toContain('"' + number + '"');
    expect(csv).toContain("'" + "+Cliente do filtro");
    expect(csv).not.toContain("529.982.247-25");
    await expect(page.getByRole("link", { name: numbers[31], exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: numbers[32], exact: true })).toHaveCount(0);
    await page.getByRole("link", { name: "Próxima" }).click();
    await expect(rows).toHaveCount(1);
    await expect(page.getByLabel("Status do pedido")).toHaveValue("paid");
    await expect(page.getByLabel("Método de pagamento")).toHaveValue("pix");
    await expect(page.getByRole("link", { name: "Anterior" })).toBeVisible();

    const search = page.getByRole("searchbox", { name: "Número, e-mail ou CPF" });
    for (const value of [numbers[0].toLowerCase(), "COMPRADOR-" + email.toUpperCase(), "52998224725"]) {
      await search.fill(value);
      await page.getByRole("button", { name: "Filtrar pedidos" }).click();
      await expect(page.getByRole("link", { name: numbers[0], exact: true })).toBeVisible();
      await expect(rows).toHaveCount(1);
      const filtered = new URL(page.url());
      expect(filtered.searchParams.has("consulta")).toBe(true);
      expect(filtered.searchParams.has("busca")).toBe(false);
      expect(filtered.search).not.toContain(encodeURIComponent(value));
    }
    const tampered = new URL(page.url());
    const token = tampered.searchParams.get("consulta")!;
    tampered.searchParams.set("consulta", (token[0] === "A" ? "B" : "A") + token.slice(1));
    const rejected = await page.request.get("/api/admin/pedidos/exportar" + tampered.search);
    expect(rejected.status()).toBe(422);
    await page.goto(tampered.href);
    await expect(page.getByRole("alert").filter({ hasText: "buscar novamente" })).toBeVisible();
  } finally {
    await db.from("orders").delete().in("number", numbers);
    await db.auth.admin.deleteUser(staff.data.user!.id);
  }
});
