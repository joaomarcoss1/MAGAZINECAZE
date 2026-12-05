import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient, type User } from "@supabase/supabase-js";

test("cada comprador consulta apenas os próprios pedidos, itens e acessos", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const service = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const client = () => createClient(url!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const shopper = client();
  const other = client();
  const password = "senha-teste-pedidos-123";
  const prefix = "rls-" + randomUUID();
  const firstEmail = prefix + "-a@example.com";
  const secondEmail = prefix + "-b@example.com";
  const users: User[] = [];
  const numbers = ["A", "B", "GUEST"].map((suffix) => prefix + "-" + suffix);
  try {
    const signup = await shopper.auth.signUp({ email: firstEmail, password });
    expect(signup.error).toBeNull();
    users.push(signup.data.user!);
    expect((await service.auth.admin.updateUserById(users[0].id, { email_confirm: true })).error).toBeNull();
    const created = await service.auth.admin.createUser({ email: secondEmail, password, email_confirm: true });
    expect(created.error).toBeNull();
    users.push(created.data.user!);
    expect((await shopper.auth.signInWithPassword({ email: firstEmail, password })).error).toBeNull();
    expect((await other.auth.signInWithPassword({ email: secondEmail, password })).error).toBeNull();

    const owners = [
      { number: numbers[0], user_id: users[0].id, customer: { name: "Cliente A", email: secondEmail } },
      { number: numbers[1], user_id: users[1].id, customer: { name: "Cliente B", email: firstEmail } },
      { number: numbers[2], user_id: null, customer: { name: "Cliente A", email: firstEmail } },
    ];
    const orders = await service.from("orders").insert(owners.map((row) => ({
      ...row, status: "paid", subtotal_cents: 5000, total_cents: 5000, payment_method: "pix",
    }))).select("id,number,user_id,customer");
    expect(orders.error).toBeNull();
    const product = await service.from("products").select("id,slug,title,type").eq("slug", "enem-completo-2027").single();
    expect(product.error).toBeNull();
    const { id: productId, slug, title, type } = product.data!;
    const ids = orders.data!.map(({ id }) => id);
    expect((await service.from("order_items").insert(ids.map((id) => ({
      order_id: id, product_id: productId, slug, title, type, unit_price_cents: 5000, quantity: 1,
    })))).error).toBeNull();
    expect((await service.from("entitlements").insert(orders.data!.map((row) => ({
      order_id: row.id, product_id: productId, user_id: row.user_id, email: row.customer.email,
    })))).error).toBeNull();

    for (const [session, visibleNumbers] of [[shopper, [numbers[0], numbers[2]]], [other, [numbers[1]]]] as const) {
      const visibleIds = orders.data!.filter((row) => visibleNumbers.includes(row.number)).map(({ id }) => id).sort();
      const visible = await session.from("orders").select("id").in("id", ids);
      expect(visible.error).toBeNull();
      expect(visible.data!.map(({ id }) => id).sort()).toEqual(visibleIds);
      for (const table of ["order_items", "entitlements"]) {
        const rows = await session.from(table).select("order_id").in("order_id", ids);
        expect(rows.error).toBeNull();
        expect(rows.data!.map(({ order_id }) => order_id).sort()).toEqual(visibleIds);
      }
      const account = await session.rpc("my_customer_orders").select("id,order_items(id)");
      expect(account.error).toBeNull();
      expect(account.data!.map(({ id }: { id: string }) => id).sort()).toEqual(visibleIds);
      expect(account.data!.every(({ order_items }: { order_items: unknown[] }) => order_items.length === 1)).toBe(true);
    }

    const login = await page.request.post("/api/auth/session", { data: { mode: "entrar", email: firstEmail, password } });
    expect(login.status()).toBe(200);
    await page.goto("/conta");
    await expect(page.getByText(numbers[0], { exact: true })).toBeVisible();
    await expect(page.getByText(numbers[2], { exact: true })).toBeVisible();
    await expect(page.getByText(numbers[1], { exact: true })).toHaveCount(0);
  } finally {
    await service.from("orders").delete().in("number", numbers);
    for (const user of users) await service.auth.admin.deleteUser(user.id);
  }
});
