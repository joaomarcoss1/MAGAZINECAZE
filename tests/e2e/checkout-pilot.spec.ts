import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("checkout piloto restringe pedidos a uma conta convidada e preserva a tentativa", async ({ page, request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const invited = process.env.E2E_CHECKOUT_PILOT_EMAIL;
  test.skip(!url || !invited, "Exige Supabase local e modo piloto");

  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const password = "senha-piloto-teste-123";
  const outsider = "fora-do-piloto-" + randomUUID() + "@example.com";
  const users: string[] = [];
  let orderId: string | undefined;

  try {
    for (const email of [invited!, outsider]) {
      const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
      expect(error).toBeNull();
      users.push(data.user!.id);
    }
    const product = await db.from("products").select("id").eq("slug", "enem-completo-2027").single();
    expect(product.error).toBeNull();

    const checkout = (context: APIRequestContext, email: string, key = randomUUID()) => context.post("/api/checkout", {
      headers: { "Idempotency-Key": key },
      data: { items: [{ id: product.data!.id, quantity: 1 }], method: "pix",
        customer: { name: "Cliente Piloto de Teste", email, cpf: "52998224725", phone: "85912345678" } },
    });
    const signIn = (email: string) => page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } });
    const guestKey = randomUUID();
    expect((await checkout(request, invited!, guestKey)).status()).toBe(403);
    expect((await signIn(outsider)).status()).toBe(200);
    expect((await checkout(page.request, invited!)).status()).toBe(403);
    expect((await signIn(invited!)).status()).toBe(200);
    expect((await checkout(page.request, outsider)).status()).toBe(403);
    const guestOrder = await db.from("orders").select("id").eq("checkout_key", guestKey).maybeSingle();
    expect(guestOrder.error).toBeNull();
    expect(guestOrder.data).toBeNull();

    const key = randomUUID();
    const allowed = await checkout(page.request, invited!, key);
    expect(allowed.status()).toBe(200);
    orderId = (await allowed.json()).orderId;
    expect(orderId).toBeTruthy();
    const replay = await checkout(page.request, invited!, key);
    expect(replay.status()).toBe(200);
    expect((await replay.json()).orderId).toBe(orderId);
  } finally {
    if (orderId) await db.from("orders").delete().eq("id", orderId);
    for (const id of users) await db.auth.admin.deleteUser(id);
  }
});
